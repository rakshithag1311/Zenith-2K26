"""FastAPI backend serving RT-05 ML predictions and user-isolated Supabase data.

Every user-specific and shared-report endpoint verifies the caller's Supabase
JWT (`Authorization: Bearer <token>`), never trusts client-supplied user IDs,
and enforces user_id scoping on top of Supabase Row Level Security (RLS).

Run (from Zenith-2K26-main/):
    uvicorn ml.api:app --reload --port 8000
"""
from __future__ import annotations

import json
import re
import threading
import time
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from ml.detector import recover_store_ids
from ml.email_service import (
    DEPARTMENT_ENV_VARS,
    build_high_severity_email,
    get_email_config_status,
    get_provider_readiness_error,
    normalize_department,
    resolve_department_recipient,
    save_department_email_config,
    send_email,
    should_trigger_high_severity_email,
)
from ml.insights import (
    CHANNEL_COLORS,
    CHANNEL_TO_UI,
    DEPT_TO_UI,
    SEVERITY_COLORS,
    escalation_rule_label,
    generate_intelligence_bundle,
)
from ml.predict import predict_single_with_confidence
from ml.supabase_store import (
    SupabaseRLSBlockedError,
    fetch_department_email_settings_from_supabase,
    fetch_email_notification_by_feedback_id,
    fetch_stores_catalog,
    fetch_user_profile,
    fetch_user_supabase_records,
    fetch_workspace_settings,
    save_feedback_prediction_and_action,
    update_action_item_status,
    upsert_department_email_settings_in_supabase,
    upsert_email_notification,
    upsert_profile,
    upsert_workspace_settings,
    verify_user_jwt,
)
from ml.unification import (
    VALID_DEPARTMENTS,
    build_store_group_key,
    canonicalize_issue,
    classify_feedback_source,
    compute_combined_priority,
    infer_region_from_store_id,
    is_non_issue_code,
    normalize_region,
    normalize_store_id,
    resolve_store_name,
    strip_customer_pii_metadata,
)

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
MODEL_DIR = ROOT / "models"
OUT_DIR = ROOT / "outputs"
SUMMARY_PATH = OUT_DIR / "intelligence_summary.json"

DATE_RANGE_DAYS = {"7d": 7, "14d": 14, "30d": 30, "qtr": 91}
SEVERITY_RANK = {"low": 0, "medium": 1, "high": 2, "critical": 3}

app = FastAPI(
    title="RT-05 Voice-of-Store ML API",
    description="User-isolated ML classification, Supabase persistence, and authorized shared store reports.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000, description="Customer or staff feedback text")
    channel: str = Field(
        default="online_review",
        description="online_review | in_app | staff_shift_note | call_centre | call_centre_ticket",
    )
    source_type: Optional[str] = Field(
        default=None,
        description="Optional normalized source: online_review | in_app | staff_shift_note | call_centre",
    )
    submitter_role: Optional[str] = Field(
        default=None,
        description="Optional submitter role (validated against authenticated role): customer | employee | imported",
    )
    is_imported: bool = Field(
        default=False,
        description="True when importing external online reviews or call-centre transcripts",
    )
    store_id: Optional[str] = Field(default=None, description="Optional store ID such as ST-D69EG")
    region: Optional[str] = Field(default=None, description="Optional store region")
    rating: Optional[float] = Field(default=None, ge=1.0, le=5.0, description="Optional star rating 1-5")
    save_to_supabase: bool = Field(default=True, description="Persist to Supabase when authenticated")


class ActionPatchRequest(BaseModel):
    status: Optional[str] = None
    assigned_department: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution_notes: Optional[str] = None
    grouped_action_ids: Optional[List[str]] = None


class DepartmentEmailsUpdateRequest(BaseModel):
    emails: Dict[str, str] = Field(default_factory=dict, description="Mapping of department name or env var to email address")
    test_mode: Optional[bool] = Field(default=None, description="Enable/disable optional single test recipient mode")
    alert_test_email: Optional[str] = Field(default=None, description="Optional test recipient email when test_mode=True")


@lru_cache(maxsize=1)
def _load_shared_summary() -> dict:
    if not SUMMARY_PATH.exists():
        return generate_intelligence_bundle(
            DATA_DIR,
            ROOT / "submission" / "R5_predictions.csv",
            ROOT / "submission" / "R5_emerging_flags.csv",
            OUT_DIR,
        )
    return json.loads(SUMMARY_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _load_taxonomy_lookup() -> Dict[str, Dict[str, str]]:
    tax = pd.read_csv(DATA_DIR / "issue_taxonomy.csv", dtype=str)
    return {
        str(r.issue_type_id): {
            "name": str(r.issue_type),
            "description": str(r.description),
            "owner": DEPT_TO_UI.get(str(r.owner_function), "Store Operations"),
            "floor": str(r.policy_severity_floor).lower(),
        }
        for r in tax.itertuples(index=False)
    }


@lru_cache(maxsize=1)
def _load_stores_df() -> pd.DataFrame:
    path = DATA_DIR / "store_master.csv"
    if not path.exists():
        return pd.DataFrame(columns=["store_id", "store_name", "city", "region"])
    return pd.read_csv(path, dtype=str)


def _extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
        return parts[1].strip()
    return None


def _resolve_authenticated_role(user: Dict[str, Any], token: str) -> tuple[str, Optional[str]]:
    """Resolve user role ('customer' | 'employee' | 'manager') from verified JWT/profile."""
    app_meta = user.get("app_metadata") or {}
    user_meta = user.get("user_metadata") or {}
    raw_role = str(app_meta.get("role") or user_meta.get("role") or "").strip().lower()
    raw_dept = app_meta.get("department") or user_meta.get("department")

    if not raw_role:
        try:
            prof = fetch_user_profile(token, user["id"])
            if prof:
                raw_role = str(prof.get("role") or "").strip().lower()
                raw_dept = raw_dept or prof.get("department")
        except SupabaseRLSBlockedError:
            pass

    if raw_role in {"customer", "shopper", "user"}:
        return "customer", None
    if raw_role in {"employee", "staff", "associate", "store_staff"}:
        return "employee", str(raw_dept) if raw_dept else None
    return "manager", str(raw_dept) if raw_dept else None


def _normalize_source_and_role(req: PredictRequest, auth_role: Optional[str]) -> tuple[str, str, str]:
    """Return (ml_channel, normalized_source_type, validated_submitter_role).

    Never trusts client-supplied `submitter_role` strings; role is derived from the
    verified authenticated user role (`auth_role`) or channel/import context.
    """
    raw_src = (req.source_type or req.channel or "online_review").strip().lower()
    if raw_src in {"call_centre", "call_centre_ticket", "call_center"}:
        ml_channel = "call_centre_ticket"
        source_type = "call_centre"
    elif raw_src in {"staff_shift_note", "staff_note", "shift_note"}:
        ml_channel = "staff_shift_note"
        source_type = "staff_shift_note"
    elif raw_src in {"in_app", "app_rating", "in_app_rating"}:
        ml_channel = "in_app"
        source_type = "in_app"
    else:
        ml_channel = "online_review"
        source_type = "online_review"

    if auth_role == "customer":
        # Customers cannot escalate their submitter_role or submit staff shift notes.
        if source_type == "staff_shift_note":
            ml_channel = "in_app"
            source_type = "in_app"
        return ml_channel, source_type, "customer"

    if auth_role == "employee":
        return ml_channel, source_type, "employee"

    if auth_role == "manager":
        if req.is_imported:
            return ml_channel, source_type, "imported"
        if source_type == "staff_shift_note":
            return ml_channel, source_type, "employee"
        return ml_channel, source_type, "customer"

    # Unauthenticated / imported feedback without a logged-in submitter:
    # preserve source_type and use 'imported' or 'unknown' rather than guessing.
    return ml_channel, source_type, "imported" if req.is_imported else "unknown"


def _require_authenticated_user(authorization: Optional[str]) -> tuple[str, Dict[str, Any]]:
    token = _extract_bearer_token(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required. Missing Bearer token.")
    try:
        user = verify_user_jwt(token)
        return token, user
    except SupabaseRLSBlockedError as exc:
        if exc.status_code == 503:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        raise HTTPException(status_code=401, detail=f"Invalid or expired session: {exc}") from exc


def _parse_iso_dt(value: Any) -> datetime:
    raw = str(value or "").strip()
    if not raw:
        return datetime.now(timezone.utc)
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return datetime.now(timezone.utc)


def _norm_region(raw: Any, store_id: str = "") -> str:
    return normalize_region(raw, store_id, _load_stores_df())


# In-process fallback cache per (user_id, feedback_id) when email_notifications table is absent in Supabase.
_EMAIL_NOTIF_LOCK = threading.Lock()
_IN_MEMORY_EMAIL_NOTIFS: Dict[tuple[str, str], Dict[str, Any]] = {}

# Durable local bridge for unauthenticated public customer submissions when Supabase anon RPC/005 is not yet applied.
# Ignored by git via *.local.json; automatically synced into Supabase when an internal employee loads the workspace.
_PUBLIC_QUEUE_LOCK = threading.Lock()
_PUBLIC_QUEUE_PATH = Path(__file__).resolve().parent / ".public_customer_queue.local.json"


def _read_public_queue() -> List[Dict[str, Any]]:
    if not _PUBLIC_QUEUE_PATH.exists():
        return []
    try:
        data = json.loads(_PUBLIC_QUEUE_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _write_public_queue(items: List[Dict[str, Any]]) -> None:
    if not items:
        if _PUBLIC_QUEUE_PATH.exists():
            _PUBLIC_QUEUE_PATH.unlink(missing_ok=True)
        return
    _PUBLIC_QUEUE_PATH.write_text(json.dumps(items, indent=2), encoding="utf-8")


def _enqueue_public_customer_feedback(entry: Dict[str, Any]) -> str:
    import uuid

    now_dt = datetime.now(timezone.utc)
    norm_txt = " ".join(str(entry.get("feedback_text") or "").strip().lower().split())
    norm_sid = str(entry.get("store_id") or "").strip().upper()
    with _PUBLIC_QUEUE_LOCK:
        items = _read_public_queue()
        # Prevent accidental rapid double-click duplicate submissions within 60 seconds
        for existing in reversed(items[-20:]):
            ex_txt = " ".join(str(existing.get("feedback_text") or "").strip().lower().split())
            ex_sid = str(existing.get("store_id") or "").strip().upper()
            if ex_txt == norm_txt and ex_sid == norm_sid:
                try:
                    ex_dt = datetime.fromisoformat(str(existing.get("created_at") or "").replace("Z", "+00:00"))
                    if (now_dt - ex_dt).total_seconds() <= 60:
                        return str(existing.get("queue_id"))
                except Exception:
                    pass
        qid = f"pub-{uuid.uuid4().hex[:12]}"
        item = {**entry, "queue_id": qid, "created_at": entry.get("created_at") or now_dt.isoformat()}
        items.append(item)
        _write_public_queue(items)
    return qid


def _sync_and_merge_public_customer_queue(
    token: str,
    user_id: str,
    auth_role: str,
    raw_records: Dict[str, List[Dict[str, Any]]],
) -> Dict[str, List[Dict[str, Any]]]:
    """Sync any queued public customer submissions to Supabase under employee auth, or merge if offline."""
    if str(auth_role or "").lower() not in {"employee", "manager", "admin"}:
        return raw_records

    with _PUBLIC_QUEUE_LOCK:
        items = _read_public_queue()
    if not items:
        return raw_records

    remaining: List[Dict[str, Any]] = []
    synced_any = False
    for item in items:
        try:
            save_feedback_prediction_and_action(
                access_token=token,
                user_id=user_id,
                feedback_text=item["feedback_text"],
                source=item.get("source", "in_app"),
                store_id=item.get("store_id"),
                region=item.get("region"),
                issue_type=item.get("issue_type", "UNCERTAIN: Needs Review"),
                severity=item.get("severity", "Medium"),
                actionable=int(item.get("actionable", 0)),
                department=item.get("department", "Store Operations"),
                confidence=float(item.get("confidence", 0.5)),
                action_description=item.get("action_description", "Review customer feedback."),
                submitter_role="customer",
                source_type=item.get("source_type", "in_app"),
                rating=item.get("rating"),
                priority=item.get("priority", "Standard"),
                model_version=item.get("model_version", "rt05-tfidf-v1"),
                prediction_status=item.get("prediction_status", "success"),
                feedback_status=item.get("feedback_status", "Received"),
                canonical_issue_id=item.get("canonical_issue_id"),
                store_group_key=item.get("store_group_key"),
                auth_role=auth_role,
            )
            synced_any = True
        except Exception:
            remaining.append(item)

    with _PUBLIC_QUEUE_LOCK:
        current = _read_public_queue()
        # Keep any newly arrived items plus items that failed to sync
        synced_ids = {i.get("queue_id") for i in items} - {r.get("queue_id") for r in remaining}
        updated = [c for c in current if c.get("queue_id") not in synced_ids]
        _write_public_queue(updated)

    if synced_any:
        try:
            raw_records = fetch_user_supabase_records(token, user_id, auth_role=auth_role)
        except SupabaseRLSBlockedError:
            pass

    if not remaining:
        return raw_records

    fb_list = list(raw_records.get("feedback_records", []))
    pred_list = list(raw_records.get("ml_predictions", []))
    act_list = list(raw_records.get("action_items", []))
    for item in remaining:
        qid = item["queue_id"]
        pid = f"pred-{qid}"
        fb_list.insert(
            0,
            {
                "id": qid,
                "user_id": None,
                "feedback_text": item["feedback_text"],
                "source": item.get("source", "in_app"),
                "source_type": item.get("source_type", "in_app"),
                "submitter_role": "customer",
                "store_id": item.get("store_id"),
                "region": item.get("region"),
                "rating": item.get("rating"),
                "status": item.get("feedback_status", "Received"),
                "canonical_issue_id": item.get("canonical_issue_id"),
                "store_group_key": item.get("store_group_key"),
                "created_at": item.get("created_at"),
            },
        )
        pred_list.insert(
            0,
            {
                "id": pid,
                "feedback_id": qid,
                "issue_type": item.get("issue_type", "UNCERTAIN: Needs Review"),
                "severity": item.get("severity", "Medium"),
                "actionable": int(item.get("actionable", 0)),
                "department": item.get("department", "Store Operations"),
                "confidence": float(item.get("confidence", 0.5)),
                "priority": item.get("priority", "Standard"),
                "created_at": item.get("created_at"),
            },
        )
        if int(item.get("actionable", 0)) == 1 or str(item.get("severity", "")).lower() in {"high", "critical"}:
            act_list.insert(
                0,
                {
                    "id": f"act-{qid}",
                    "prediction_id": pid,
                    "action_description": item.get("action_description", "Review customer feedback."),
                    "assigned_department": item.get("department", "Store Operations"),
                    "status": "Open",
                    "priority": item.get("severity", "Medium"),
                    "store_id": item.get("store_id"),
                    "canonical_issue_id": item.get("canonical_issue_id"),
                    "store_group_key": item.get("store_group_key"),
                    "created_at": item.get("created_at"),
                },
            )
    return {
        **raw_records,
        "feedback_records": fb_list,
        "ml_predictions": pred_list,
        "action_items": act_list,
    }


def _norm_store_id(raw: Any) -> str:
    return normalize_store_id(raw)


def _norm_dept(raw: Any) -> str:
    val = str(raw or "").strip()
    if val == "Store Ops":
        return "Store Operations"
    if val in VALID_DEPARTMENTS:
        return val
    if val in {"Needs Manual Review", "None (not actionable)"}:
        return val
    return "Needs Manual Review"


def _resolve_action_assignment(act: Dict[str, Any], dept: str) -> tuple[str, str, str]:
    """Return (assigned_owner, clean_description, resolution_notes) consistently."""
    raw_desc = str(act.get("action_description") or f"Review with {dept}")
    owner_col = str(act.get("assigned_to") or "").strip()
    owner_match = re.search(r"\[Assigned:\s*([^\]]+)\]", raw_desc, flags=re.IGNORECASE)
    notes_match = re.search(r"\[Notes:\s*([^\]]+)\]", raw_desc, flags=re.IGNORECASE)

    if owner_col and owner_col.lower() != "unassigned":
        assigned_owner = owner_col
    elif owner_match and owner_match.group(1).strip():
        assigned_owner = owner_match.group(1).strip()
    elif dept in VALID_DEPARTMENTS:
        assigned_owner = f"{dept} Team"
    else:
        assigned_owner = "Unassigned"

    notes_col = str(act.get("resolution_notes") or "").strip()
    resolution_notes = notes_col or (notes_match.group(1).strip() if notes_match else "")
    clean_desc = re.sub(r"\[Manual Task\]\s*", "", raw_desc, flags=re.IGNORECASE)
    clean_desc = re.sub(r"\s*\[Assigned:\s*[^\]]+\]\s*", " ", clean_desc, flags=re.IGNORECASE)
    clean_desc = re.sub(r"\s*\[Notes:\s*[^\]]+\]\s*", " ", clean_desc, flags=re.IGNORECASE).strip()
    return assigned_owner, (clean_desc or f"Review with {dept}"), resolution_notes


def _norm_sev(raw: Any) -> str:
    val = str(raw or "").strip().lower()
    if val in {"critical", "high", "medium", "low"}:
        return val.capitalize()
    return "Low"


def _is_non_issue(issue_type: str) -> bool:
    return issue_type.startswith("NI01") or issue_type.startswith("NI02") or issue_type.startswith("NI03")


def _build_user_records_joined(user_records: Dict[str, List[Dict[str, Any]]]) -> tuple[List[dict], List[dict]]:
    fb_rows = user_records["feedback_records"]
    pred_rows = user_records["ml_predictions"]
    act_rows = user_records["action_items"]
    tax_lookup = _load_taxonomy_lookup()
    stores_df = _load_stores_df()

    fb_by_id = {str(r["id"]): r for r in fb_rows}
    pred_by_fb: Dict[str, Dict[str, Any]] = {}
    for p in pred_rows:
        fid = str(p["feedback_id"])
        if fid not in pred_by_fb:
            pred_by_fb[fid] = p
    pred_by_id = {str(p["id"]): p for p in pred_rows}

    joined_feedback = []
    for fb in fb_rows:
        pred = pred_by_fb.get(str(fb["id"]))
        issue_type = str((pred or {}).get("issue_type") or "Unclassified")
        raw_dept = str((pred or {}).get("department") or "").strip()
        dept = (
            "Needs Manual Review"
            if issue_type.upper().startswith("UNCERTAIN") or raw_dept == "Needs Manual Review"
            else "None (not actionable)"
            if _is_non_issue(issue_type) or raw_dept == "None (not actionable)"
            else _norm_dept(raw_dept)
        )
        sid = normalize_store_id(fb.get("store_id"))
        text = str(fb.get("feedback_text") or "")
        canon_code, canon_label, canon_dept, is_groupable = canonicalize_issue(
            issue_type, text, dept, tax_lookup
        )
        group_key = build_store_group_key(sid, canon_code, is_groupable)
        src_info = classify_feedback_source(
            fb.get("submitter_role"), fb.get("source"), fb.get("source_type")
        )
        joined_feedback.append(
            {
                "fb": fb,
                "pred": pred,
                "dt": _parse_iso_dt(fb.get("created_at")),
                "storeId": sid,
                "storeName": resolve_store_name(sid, stores_df),
                "region": normalize_region(fb.get("region"), sid, stores_df),
                "channel": CHANNEL_TO_UI.get(str(fb.get("source") or ""), "Online Reviews"),
                "sourceGroup": src_info["sourceGroup"],
                "sourceLabel": src_info["sourceBadge"],
                "sourceDetail": src_info["sourceDetail"],
                "issueType": issue_type,
                "canonicalCode": canon_code,
                "canonicalLabel": canon_label,
                "canonicalDepartment": canon_dept,
                "isGroupable": is_groupable,
                "groupKey": group_key,
                "department": dept,
                "severity": _norm_sev((pred or {}).get("severity")),
                "actionable": bool((pred or {}).get("actionable")),
                "confidence": float((pred or {}).get("confidence") or 0.9),
                "safeMetadata": strip_customer_pii_metadata(fb.get("metadata")),
            }
        )

    joined_actions = []
    for act in act_rows:
        pred = pred_by_id.get(str(act.get("prediction_id")))
        fb = fb_by_id.get(str(pred["feedback_id"])) if pred else None
        joined_actions.append({"act": act, "pred": pred, "fb": fb})

    return joined_feedback, joined_actions


@app.get("/api/v1/health")
def health() -> dict:
    model_files = (
        "issue_type_model.joblib",
        "issue_calibrator.joblib",
        "semantic_model.joblib",
        "severity_model.joblib",
        "actionable_model.joblib",
    )
    return {
        "status": "ok",
        "modelsReady": all((MODEL_DIR / f).exists() for f in model_files),
        "modelsLoadedCount": sum(1 for f in model_files if (MODEL_DIR / f).exists()),
        "authIsolation": "enabled",
    }


def _aggregate_issue_groups_for_window(
    rows: List[dict],
    tax_lookup: Dict[str, Dict[str, str]],
    now_dt: datetime,
) -> List[Dict[str, Any]]:
    """Collapse duplicate/corroborated reports for the same store+issue into unique problem groups."""
    buckets: Dict[str, List[dict]] = defaultdict(list)
    for r in rows:
        if _is_non_issue(r["issueType"]) or r["issueType"].upper().startswith("MANUAL:"):
            continue
        key = r.get("groupKey") or f"SINGLE::{r['fb']['id']}"
        buckets[key].append(r)

    groups: List[Dict[str, Any]] = []
    for key, grp in buckets.items():
        canon_code = grp[0]["canonicalCode"]
        prio = compute_combined_priority(grp, canonical_code=canon_code, taxonomy_lookup=tax_lookup, now_dt=now_dt)
        dept = grp[0]["canonicalDepartment"] if grp[0].get("isGroupable") else grp[0]["department"]
        groups.append(
            {
                "key": key,
                "rows": grp,
                "department": dept,
                "effectiveSeverity": prio["effectiveSeverity"],
                "combinedPriority": prio["combinedPriority"],
                "combinedPriorityScore": prio["combinedPriorityScore"],
                "actionable": any(r["actionable"] for r in grp),
                "isGrouped": bool(grp[0].get("groupKey")) and len(grp) >= 2,
            }
        )
    return groups


@app.get("/api/v1/stores")
def get_canonical_stores(authorization: Optional[str] = Header(default=None)) -> dict:
    """Return authoritative store list from Supabase `public.stores` merged with store_master.csv."""
    token = _extract_bearer_token(authorization)
    supa_rows = fetch_stores_catalog(token)
    by_id: Dict[str, Dict[str, Any]] = {}

    stores_df = _load_stores_df()
    for row in stores_df.itertuples(index=False):
        sid = normalize_store_id(getattr(row, "store_id", ""))
        if not sid:
            continue
        by_id[sid] = {
            "store_id": sid,
            "store_name": str(getattr(row, "store_name", "") or f"Store {sid}"),
            "city": str(getattr(row, "city", "") or ""),
            "region": str(getattr(row, "region", "") or "South"),
            "is_active": True,
        }

    for default_store in (
        {"store_id": "HYD-024", "store_name": "Hyderabad Store", "city": "Hyderabad", "region": "South", "is_active": True},
        {"store_id": "ST-BLR-01", "store_name": "Indiranagar Store", "city": "Bengaluru", "region": "South", "is_active": True},
        {"store_id": "ST-HYD-01", "store_name": "Banjara Hills Store", "city": "Hyderabad", "region": "South", "is_active": True},
        {"store_id": "ST-CHN-01", "store_name": "T. Nagar Store", "city": "Chennai", "region": "South", "is_active": True},
        {"store_id": "ST-MUM-02", "store_name": "Bandra Store", "city": "Mumbai", "region": "West", "is_active": True},
        {"store_id": "ST-PUN-03", "store_name": "Kothrud Store", "city": "Pune", "region": "West", "is_active": True},
        {"store_id": "ST-DEL-01", "store_name": "Connaught Place Store", "city": "New Delhi", "region": "North", "is_active": True},
    ):
        if default_store["store_id"] not in by_id:
            by_id[default_store["store_id"]] = default_store

    for rec in supa_rows:
        sid = normalize_store_id(rec.get("store_id"))
        if not sid or rec.get("is_active") is False:
            continue
        by_id[sid] = {
            "store_id": sid,
            "store_name": str(rec.get("store_name") or by_id.get(sid, {}).get("store_name") or f"Store {sid}"),
            "city": str(rec.get("city") or by_id.get(sid, {}).get("city") or ""),
            "region": str(rec.get("region") or by_id.get(sid, {}).get("region") or "South"),
            "is_active": True,
        }

    stores = sorted(by_id.values(), key=lambda s: (0 if s["store_id"] == "HYD-024" else 1, s["store_id"]))
    return {"stores": stores, "source": "supabase_and_master" if supa_rows else "store_master"}


@app.get("/api/v1/overview")
def get_user_overview(
    region: str = "all",
    dateRange: str = "7d",
    authorization: Optional[str] = Header(default=None),
) -> dict:
    """Return unified store-level overview KPIs and charts permitted for the authenticated user."""
    token, user = _require_authenticated_user(authorization)
    auth_role, _ = _resolve_authenticated_role(user, token)
    try:
        raw_records = fetch_user_supabase_records(token, user["id"], auth_role=auth_role)
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    raw_records = _sync_and_merge_public_customer_queue(token, user["id"], auth_role, raw_records)

    joined_fb, joined_act = _build_user_records_joined(raw_records)
    tax_lookup = _load_taxonomy_lookup()
    reg_filter = region.lower()

    days = DATE_RANGE_DAYS.get(dateRange, 7)
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)
    prev_cutoff = now - timedelta(days=days * 2)

    cur = [
        r
        for r in joined_fb
        if r["dt"] >= cutoff and (reg_filter == "all" or r["region"] == reg_filter)
    ]
    prev = [
        r
        for r in joined_fb
        if prev_cutoff <= r["dt"] < cutoff and (reg_filter == "all" or r["region"] == reg_filter)
    ]

    cur_issues = [r for r in cur if not _is_non_issue(r["issueType"]) and not r["issueType"].upper().startswith("MANUAL:")]
    cur_groups = _aggregate_issue_groups_for_window(cur, tax_lookup, now)
    prev_groups = _aggregate_issue_groups_for_window(prev, tax_lookup, now)

    total_fb = len(cur)
    prev_fb = len(prev)
    issues_cnt = len(cur_groups)
    prev_issues_cnt = len(prev_groups)

    high_cnt = sum(1 for g in cur_groups if g["effectiveSeverity"] in {"High", "Critical"})
    prev_high_cnt = sum(1 for g in prev_groups if g["effectiveSeverity"] in {"High", "Critical"})

    act_pct = round((sum(1 for r in cur if r["actionable"]) / total_fb) * 100.0, 1) if total_fb else 0.0
    prev_act_pct = round((sum(1 for r in prev if r["actionable"]) / prev_fb) * 100.0, 1) if prev_fb else 0.0

    # Store+issue spikes across unified customer + employee reports (>= 2 reports for same store+issue)
    emerging_cnt = sum(1 for g in cur_groups if g["isGrouped"])

    # Consolidate open action items by store_group_key so duplicate tasks aren't double-counted
    joined_by_fb_id = {str(r["fb"]["id"]): r for r in joined_fb}
    open_action_keys = set()
    for a in joined_act:
        if str(a["act"].get("status") or "") in {"Resolved", "Rejected"}:
            continue
        fb_obj = a.get("fb") or {}
        fb_joined = joined_by_fb_id.get(str(fb_obj.get("id") or ""))
        eff_region = fb_joined["region"] if fb_joined else _norm_region(fb_obj.get("region"), str(fb_obj.get("store_id") or ""))
        if reg_filter != "all" and eff_region != reg_filter:
            continue
        gkey = (fb_joined or {}).get("groupKey") or str(a["act"].get("store_group_key") or "") or f"ACT::{a['act']['id']}"
        open_action_keys.add(gkey)

    ch_order = ["Online Reviews", "App Ratings", "Staff WhatsApp Notes", "Call Centre"]
    channels = []
    for ch in ch_order:
        sub = [r for r in cur if r["channel"] == ch]
        cnt = len(sub)
        channels.append(
            {
                "channel": ch,
                "count": cnt,
                "share": round((cnt / total_fb) * 100.0, 1) if total_fb else 0.0,
                "actionablePct": round((sum(1 for r in sub if r["actionable"]) / cnt) * 100.0) if cnt else 0,
                "color": CHANNEL_COLORS[ch],
            }
        )

    dept_order = ["Store Operations", "Supply Chain", "Digital", "Merchandising", "HR"]
    departments = []
    for dept in dept_order:
        sub_groups = [g for g in cur_groups if g["department"] == dept]
        cnt = len(sub_groups)
        departments.append(
            {
                "department": dept,
                "issues": cnt,
                "highSeverity": sum(1 for g in sub_groups if g["effectiveSeverity"] in {"High", "Critical"}),
                "actionablePct": round((sum(1 for g in sub_groups if g["actionable"]) / cnt) * 100.0) if cnt else 0,
                "avgResolutionHrs": 0,
            }
        )

    sev_order = ["Critical", "High", "Medium", "Low"]
    severity_breakdown = []
    for sev in sev_order:
        cnt = sum(1 for g in cur_groups if g["effectiveSeverity"] == sev)
        prev_cnt = sum(1 for g in prev_groups if g["effectiveSeverity"] == sev)
        wow = round(((cnt - prev_cnt) / max(prev_cnt, 1)) * 100.0, 1) if prev_cnt else 0.0
        severity_breakdown.append(
            {
                "severity": sev,
                "count": cnt,
                "share": round((cnt / issues_cnt) * 100.0, 1) if issues_cnt else 0.0,
                "wowDelta": wow,
                "color": SEVERITY_COLORS[sev],
            }
        )

    # Weekly trend across user's last 4 weeks (grouped unique store issues)
    weekly_trend = []
    for w_back in range(3, -1, -1):
        w_end = now - timedelta(days=w_back * 7)
        w_start = w_end - timedelta(days=7)
        w_rows = [
            r
            for r in joined_fb
            if w_start <= r["dt"] < w_end and (reg_filter == "all" or r["region"] == reg_filter)
        ]
        w_groups = _aggregate_issue_groups_for_window(w_rows, tax_lookup, now)
        w_cnt = len(w_groups)
        weekly_trend.append(
            {
                "week": "Current Week" if w_back == 0 else f"-{w_back}w",
                "issues": w_cnt,
                "highSeverity": sum(1 for g in w_groups if g["effectiveSeverity"] in {"High", "Critical"}),
                "sentiment": 70 if w_cnt == 0 else max(30, 80 - w_cnt * 4),
                "forecast": w_cnt if w_back == 0 else None,
            }
        )

    def _pct_delta(c: int, p: int) -> float:
        if p == 0:
            return 0.0
        return round(((c - p) / p) * 100.0, 1)

    return {
        "dataSourceMode": "user_supabase",
        "isNewUser": len(joined_fb) == 0,
        "totalFeedback": total_fb,
        "totalFeedbackDeltaPct": _pct_delta(total_fb, prev_fb),
        "customerFeedbackCount": sum(1 for r in cur if r["sourceGroup"] == "customer"),
        "employeeFeedbackCount": sum(1 for r in cur if r["sourceGroup"] == "employee"),
        "rawIssueReports": len(cur_issues),
        "issuesDetected": issues_cnt,
        "issuesDetectedDeltaPct": _pct_delta(issues_cnt, prev_issues_cnt),
        "highSeverityIssues": high_cnt,
        "highSeverityDeltaPct": _pct_delta(high_cnt, prev_high_cnt),
        "actionablePct": act_pct,
        "actionableDeltaPts": round(act_pct - prev_act_pct, 1),
        "emergingIssues": emerging_cnt,
        "emergingDeltaCount": emerging_cnt,
        "escalationsThisWeek": len(open_action_keys),
        "escalationsDeltaPct": 0.0,
        "channels": channels,
        "departments": departments,
        "severityBreakdown": severity_breakdown,
        "weeklyTrend": weekly_trend,
    }


@app.get("/api/v1/dashboard")
def get_user_dashboard(authorization: Optional[str] = Header(default=None)) -> dict:
    """Return store-level feedback, predictions, categories, rising problems, and actions."""
    token, user = _require_authenticated_user(authorization)
    auth_role, _ = _resolve_authenticated_role(user, token)
    try:
        raw_records = fetch_user_supabase_records(token, user["id"], auth_role=auth_role)
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    raw_records = _sync_and_merge_public_customer_queue(token, user["id"], auth_role, raw_records)

    joined_fb, joined_act = _build_user_records_joined(raw_records)
    tax_lookup = _load_taxonomy_lookup()
    notif_by_fb: Dict[str, Dict[str, Any]] = {
        str(n.get("feedback_id")): n for n in raw_records.get("email_notifications", []) if n.get("feedback_id")
    }
    with _EMAIL_NOTIF_LOCK:
        for (uid, fb_key), cached_row in _IN_MEMORY_EMAIL_NOTIFS.items():
            if uid == str(user["id"]) and fb_key not in notif_by_fb:
                notif_by_fb[fb_key] = cached_row

    def _format_notif_summary(
        notif: Optional[Dict[str, Any]],
        *,
        feedback_id: str,
        issue_type: str,
        severity: str,
        department: str,
    ) -> Optional[Dict[str, Any]]:
        outcome_hint = (
            "irrelevant"
            if _is_non_issue(issue_type)
            else "new_retail_review"
            if issue_type.upper().startswith("UNCERTAIN") or department == "Needs Manual Review"
            else "recognised"
        )
        is_urgent_dept = should_trigger_high_severity_email(outcome_hint, severity, department)

        if not notif:
            if not is_urgent_dept:
                return None
            canon_dept, live_recipient, cfg_err = resolve_department_recipient(department)
            prov_err = get_provider_readiness_error()
            effective_err = cfg_err or prov_err or "High-severity email alert has not been sent yet."
            missing_var = (
                DEPARTMENT_ENV_VARS.get(canon_dept or department)
                if not live_recipient
                else ("RESEND_API_KEY" if prov_err and "RESEND_API_KEY" in prov_err else "EMAIL_FROM" if prov_err and "EMAIL_FROM" in prov_err else None)
            )
            return {
                "feedbackId": str(feedback_id),
                "status": "failed" if (cfg_err or prov_err) else "pending",
                "department": canon_dept or department,
                "recipientEmail": live_recipient,
                "recipientConfigured": bool(live_recipient),
                "missingEnvVar": missing_var,
                "provider": None,
                "error": effective_err,
                "attempts": 0,
                "sentAt": None,
            }

        status_val = str(notif.get("status") or "pending").lower()
        dept_name = str(notif.get("assigned_department") or department or "")
        canon_dept = normalize_department(dept_name) or dept_name
        if status_val == "sent":
            return {
                "feedbackId": str(notif.get("feedback_id") or feedback_id),
                "status": "sent",
                "department": dept_name,
                "recipientEmail": notif.get("recipient_email"),
                "recipientConfigured": bool(notif.get("recipient_email")),
                "missingEnvVar": None,
                "provider": notif.get("provider"),
                "error": None,
                "attempts": int(notif.get("attempts") or 1),
                "sentAt": notif.get("sent_at"),
            }

        # Check live config status so configuring a missing recipient in Settings immediately updates cards before Retry
        _, live_recipient, cfg_err = resolve_department_recipient(canon_dept)
        prov_err = get_provider_readiness_error()
        stored_recipient = notif.get("recipient_email")
        effective_recipient = live_recipient or stored_recipient
        recipient_ready = bool(live_recipient)
        missing_var = (
            DEPARTMENT_ENV_VARS.get(canon_dept)
            if not recipient_ready
            else ("RESEND_API_KEY" if prov_err and "RESEND_API_KEY" in prov_err else "EMAIL_FROM" if prov_err and "EMAIL_FROM" in prov_err else None)
        )
        return {
            "feedbackId": str(notif.get("feedback_id") or feedback_id),
            "status": status_val,
            "department": dept_name,
            "recipientEmail": effective_recipient,
            "recipientConfigured": recipient_ready,
            "missingEnvVar": missing_var,
            "provider": notif.get("provider"),
            "error": notif.get("error_message") or cfg_err or prov_err,
            "attempts": int(notif.get("attempts") or 0),
            "sentAt": notif.get("sent_at"),
        }

    now_dt = datetime.now(timezone.utc)
    joined_by_fb_id = {str(r["fb"]["id"]): r for r in joined_fb}

    # Pre-compute store-level groups (strictly per store_id + canonical issue) & combined priorities
    group_rows_map: Dict[str, List[dict]] = defaultdict(list)
    for r in joined_fb:
        if r.get("groupKey"):
            group_rows_map[r["groupKey"]].append(r)

    group_priority_map: Dict[str, Dict[str, Any]] = {}
    for gkey, rows in group_rows_map.items():
        group_priority_map[gkey] = compute_combined_priority(
            rows,
            canonical_code=rows[0]["canonicalCode"],
            taxonomy_lookup=tax_lookup,
            now_dt=now_dt,
        )

    def _build_supporting_item(r_row: dict) -> Dict[str, Any]:
        fb_obj = r_row["fb"]
        fb_id_str = str(fb_obj["id"])
        conf_raw = float(r_row["confidence"])
        conf_pct_val = round(conf_raw * 100) if conf_raw <= 1.0 else round(conf_raw)
        return {
            "id": fb_id_str,
            "sourceGroup": r_row["sourceGroup"],
            "sourceLabel": r_row["sourceLabel"],
            "sourceDetail": r_row["sourceDetail"],
            "channel": r_row["channel"],
            "originalText": str(fb_obj.get("feedback_text") or ""),
            "timestamp": str(fb_obj.get("created_at") or "").replace("T", " ")[:16],
            "date": str(fb_obj.get("created_at") or "")[:10],
            "severity": r_row["severity"],
            "confidence": conf_pct_val,
            "issueCategory": r_row["issueType"],
            "emailNotification": _format_notif_summary(
                notif_by_fb.get(fb_id_str),
                feedback_id=fb_id_str,
                issue_type=r_row["issueType"],
                severity=r_row["severity"],
                department=r_row["department"],
            ),
        }

    # Consolidate action items by store_group_key (avoiding duplicate action tasks for the same store problem)
    action_by_fb: Dict[str, Dict[str, Any]] = {}
    action_by_group: Dict[str, Dict[str, Any]] = {}
    consolidated_buckets: Dict[str, List[dict]] = defaultdict(list)

    for item in joined_act:
        act = item["act"]
        fb_obj = item.get("fb")
        fb_joined = joined_by_fb_id.get(str(fb_obj["id"])) if fb_obj and fb_obj.get("id") is not None else None
        if fb_obj and fb_obj.get("id") is not None:
            fb_key = str(fb_obj["id"])
            if fb_key not in action_by_fb:
                action_by_fb[fb_key] = act
        is_manual_item = "[manual task]" in str(act.get("action_description") or "").lower() or str(
            (item.get("pred") or {}).get("issue_type") or ""
        ).upper().startswith("MANUAL:")
        gkey = (fb_joined or {}).get("groupKey") or str(act.get("store_group_key") or "").strip() or None
        is_open = str(act.get("status") or "Pending").lower() not in {"resolved", "rejected"}
        if gkey and not is_manual_item:
            bucket_key = f"{gkey}::{'open' if is_open else 'closed'}"
            if gkey not in action_by_group or is_open:
                action_by_group[gkey] = act
        else:
            bucket_key = f"ACT::{act['id']}"
        consolidated_buckets[bucket_key].append({"item": item, "fb_joined": fb_joined, "gkey": gkey, "is_manual": is_manual_item})

    # 2. Unified Action items (one task per grouped store problem)
    action_items = []
    for bucket_entries in consolidated_buckets.values():
        primary_entry = bucket_entries[0]
        act = primary_entry["item"]["act"]
        pred = primary_entry["item"]["pred"] or {}
        fb = primary_entry["item"]["fb"] or {}
        fb_joined = primary_entry["fb_joined"]
        gkey = primary_entry["gkey"]
        is_manual = primary_entry["is_manual"]

        raw_act_dept = str(act.get("assigned_department") or pred.get("department") or "").strip()
        dept = _norm_dept(raw_act_dept)
        assigned_owner, clean_desc, res_notes = _resolve_action_assignment(act, dept)
        grouped_action_ids = [str(e["item"]["act"]["id"]) for e in bucket_entries if e["item"]["act"].get("id") is not None]

        if gkey and gkey in group_rows_map and not is_manual:
            supp_rows = sorted(group_rows_map[gkey], key=lambda r: r["dt"], reverse=True)
            prio = group_priority_map[gkey]
            sev = prio["effectiveSeverity"]
            issue_title = supp_rows[0]["canonicalLabel"]
            if dept in VALID_DEPARTMENTS and supp_rows[0]["canonicalDepartment"] in VALID_DEPARTMENTS:
                dept = supp_rows[0]["canonicalDepartment"]
            sid = supp_rows[0]["storeId"]
            store_name = supp_rows[0]["storeName"]
            region_val = supp_rows[0]["region"]
            supporting_feedback = [_build_supporting_item(sr) for sr in supp_rows]
            latest_dt_str = supp_rows[0]["dt"].isoformat().replace("T", " ")[:16]
            created_dt_str = str(act.get("created_at") or "").replace("T", " ")[:16]
            updated_dt_str = max(
                [str(e["item"]["act"].get("updated_at") or e["item"]["act"].get("created_at") or "").replace("T", " ")[:16] for e in bucket_entries]
                + [latest_dt_str]
            )
            conf_pct = round(max(float(sr["confidence"]) * 100 if sr["confidence"] <= 1.0 else sr["confidence"] for sr in supp_rows))
            desc_text = str(supp_rows[0]["fb"].get("feedback_text") or clean_desc)
            evidence_summary = [
                f"[{sf['sourceLabel']} · {sf['sourceDetail']}] {sf['originalText'][:180]}"
                for sf in supporting_feedback
            ]
            # Pick representative email notification (prefer sent or failed needing action)
            notifs = [sf["emailNotification"] for sf in supporting_feedback if sf.get("emailNotification")]
            rep_notif = next((n for n in notifs if n["status"] != "sent"), notifs[0] if notifs else None)
            rep_fb_id = rep_notif["feedbackId"] if rep_notif else (str(fb.get("id")) if fb.get("id") is not None else None)
        else:
            sev = _norm_sev(pred.get("severity"))
            sid = _norm_store_id(fb.get("store_id"))
            store_name = fb_joined["storeName"] if fb_joined else resolve_store_name(sid, _load_stores_df())
            region_val = fb_joined["region"] if fb_joined else _norm_region(fb.get("region"), sid)
            conf_raw = float(pred.get("confidence") or 0.9)
            conf_pct = round(conf_raw * 100) if conf_raw <= 1.0 else round(conf_raw)
            issue_title = str(pred.get("issue_type") or "Store Feedback Task").replace("MANUAL: ", "")
            desc_text = str(fb.get("feedback_text") or clean_desc).replace("[Manual Task] ", "").strip()
            if fb_joined:
                prio = compute_combined_priority(
                    [fb_joined], canonical_code=fb_joined["canonicalCode"], taxonomy_lookup=tax_lookup, now_dt=now_dt
                )
                supporting_feedback = [_build_supporting_item(fb_joined)]
                evidence_summary = [f"[{supporting_feedback[0]['sourceLabel']} · {supporting_feedback[0]['sourceDetail']}] {desc_text[:180]}"]
            else:
                prio = {
                    "combinedPriority": sev,
                    "combinedPriorityScore": float({"Critical": 88, "High": 72, "Medium": 45, "Low": 20}.get(sev, 20)),
                    "effectiveSeverity": sev,
                    "customerReportCount": 0,
                    "employeeReportCount": 1 if is_manual else 0,
                    "totalReportCount": 1,
                    "impactScope": "Store Operations",
                    "policyFlag": None,
                    "latestReportedAt": str(act.get("created_at") or ""),
                    "priorityRationale": f"{sev} severity",
                }
                supporting_feedback = []
                evidence_summary = [desc_text]
            created_dt_str = str(act.get("created_at") or "").replace("T", " ")[:16]
            updated_dt_str = str(act.get("updated_at") or act.get("created_at") or "").replace("T", " ")[:16]
            latest_dt_str = str(fb.get("created_at") or act.get("created_at") or "").replace("T", " ")[:16]
            rep_fb_id = str(fb.get("id")) if fb.get("id") is not None else None
            rep_notif = (
                _format_notif_summary(
                    notif_by_fb.get(rep_fb_id),
                    feedback_id=rep_fb_id,
                    issue_type=str(pred.get("issue_type") or ""),
                    severity=sev,
                    department=dept,
                )
                if rep_fb_id is not None
                else None
            )

        action_items.append(
            {
                "id": str(act["id"]),
                "groupedActionIds": grouped_action_ids,
                "storeGroupKey": gkey,
                "issueTitle": issue_title,
                "description": desc_text,
                "storeId": sid,
                "storeName": store_name,
                "storeIdentificationRequired": not bool(sid),
                "region": region_val,
                "severity": sev,
                "combinedPriority": prio["combinedPriority"],
                "combinedPriorityScore": prio["combinedPriorityScore"],
                "priorityRationale": prio["priorityRationale"],
                "impactScope": prio["impactScope"],
                "department": dept,
                "assignedOwner": assigned_owner,
                "escalationStatus": (
                    "Verification Hold"
                    if dept == "Needs Manual Review"
                    else "Mandatory Escalation"
                    if sev in {"Critical", "High"}
                    else "Standard Queue"
                ),
                "status": str(act.get("status") or "Pending"),
                "createdAt": created_dt_str,
                "updatedAt": updated_dt_str,
                "latestReportedAt": latest_dt_str,
                "confidence": conf_pct,
                "verified": dept != "Needs Manual Review",
                "policyFlag": prio.get("policyFlag"),
                "mergedIncidentId": (
                    f"GRP-{sid}-{supp_rows[0]['canonicalCode']}"
                    if (gkey and gkey in group_rows_map and len(group_rows_map[gkey]) >= 2 and not is_manual)
                    else None
                ),
                "customerReportCount": prio["customerReportCount"],
                "employeeReportCount": prio["employeeReportCount"],
                "evidenceCount": len(supporting_feedback) if supporting_feedback else 1,
                "evidenceSummary": evidence_summary,
                "supportingFeedback": supporting_feedback,
                "recommendedAction": clean_desc,
                "resolutionNotes": res_notes or None,
                "isManual": is_manual,
                "feedbackId": rep_fb_id,
                "emailNotification": rep_notif,
            }
        )

    action_items.sort(
        key=lambda a: (
            0 if str(a["status"]).lower() not in {"resolved", "rejected"} else 1,
            -float(a.get("combinedPriorityScore") or 0.0),
            str(a.get("latestReportedAt") or ""),
        ),
    )

    # 1. Unified Feedback entries strictly belonging to this user (both Customer + Employee)
    feedback_entries = []
    for r in joined_fb:
        fb = r["fb"]
        conf_pct = round(r["confidence"] * 100) if r["confidence"] <= 1.0 else round(r["confidence"])
        sid = r["storeId"]
        gkey = r.get("groupKey")
        linked_act = action_by_fb.get(str(fb["id"])) or (action_by_group.get(gkey) if gkey else None)
        act_dept_raw = (linked_act or {}).get("assigned_department") or r["department"]
        effective_dept = (
            "Needs Manual Review"
            if str(act_dept_raw) == "Needs Manual Review" or r["department"] == "Needs Manual Review"
            else "None (not actionable)"
            if str(act_dept_raw) == "None (not actionable)" or r["department"] == "None (not actionable)"
            else _norm_dept(act_dept_raw)
        )
        if linked_act:
            assigned_owner, _, _ = _resolve_action_assignment(linked_act, effective_dept)
            act_status = str(linked_act.get("status") or "Pending")
            act_id = str(linked_act["id"])
        else:
            assigned_owner = f"{effective_dept} Team" if effective_dept in VALID_DEPARTMENTS else "Unassigned"
            act_status = None
            act_id = None
        assignment_status = (
            "Assigned"
            if effective_dept in VALID_DEPARTMENTS
            else "Manual Review"
            if effective_dept == "Needs Manual Review"
            else "Not Actionable"
        )
        if gkey and gkey in group_priority_map:
            prio_info = group_priority_map[gkey]
        else:
            prio_info = compute_combined_priority(
                [r], canonical_code=r["canonicalCode"], taxonomy_lookup=tax_lookup, now_dt=now_dt
            )
        merged_id = (
            f"GRP-{sid}-{r['canonicalCode']}"
            if (gkey and gkey in group_rows_map and len(group_rows_map[gkey]) >= 2)
            else None
        )
        feedback_entries.append(
            {
                "id": str(fb["id"]),
                "timestamp": str(fb.get("created_at") or "").replace("T", " ")[:16],
                "date": str(fb.get("created_at") or "")[:10],
                "channel": r["channel"],
                "submitterRole": str(
                    fb.get("submitter_role")
                    or (
                        "employee"
                        if str(fb.get("source") or "") == "staff_shift_note"
                        else "imported"
                        if str(fb.get("source") or "") in {"call_centre", "call_centre_ticket"}
                        else "customer"
                        if str(fb.get("source") or "") in {"online_review", "in_app"}
                        else "unknown"
                    )
                ),
                "sourceType": str(
                    fb.get("source_type")
                    or (
                        "call_centre"
                        if str(fb.get("source") or "") in {"call_centre", "call_centre_ticket"}
                        else fb.get("source") or "online_review"
                    )
                ),
                "sourceGroup": r["sourceGroup"],
                "sourceLabel": r["sourceLabel"],
                "sourceDetail": r["sourceDetail"],
                "storeId": sid,
                "storeName": r["storeName"],
                "storeIdentificationRequired": not bool(sid),
                "region": r["region"],
                "language": "Auto-Detected",
                "originalText": str(fb.get("feedback_text") or ""),
                "normalizedText": str(fb.get("feedback_text") or ""),
                "issueCategory": r["issueType"],
                "canonicalIssueId": r["canonicalCode"],
                "storeGroupKey": gkey,
                "mergedIncidentId": merged_id,
                "department": effective_dept,
                "assignedDepartment": effective_dept if effective_dept in VALID_DEPARTMENTS else None,
                "assignedOwner": assigned_owner,
                "assignmentStatus": assignment_status,
                "actionId": act_id,
                "actionStatus": act_status,
                "severity": r["severity"],
                "combinedPriority": prio_info["combinedPriority"],
                "combinedPriorityScore": prio_info["combinedPriorityScore"],
                "priorityRationale": prio_info["priorityRationale"],
                "groupCustomerCount": prio_info["customerReportCount"],
                "groupEmployeeCount": prio_info["employeeReportCount"],
                "groupTotalCount": prio_info["totalReportCount"],
                "actionable": r["actionable"],
                "verified": effective_dept != "Needs Manual Review",
                "confidence": conf_pct,
                "sentimentScore": -0.5 if r["actionable"] else 0.2,
                "policyFlag": prio_info.get("policyFlag"),
                "emailNotification": _format_notif_summary(
                    notif_by_fb.get(str(fb["id"])),
                    feedback_id=str(fb["id"]),
                    issue_type=r["issueType"],
                    severity=r["severity"],
                    department=effective_dept,
                ),
            }
        )

    # 3. Problem categories aggregated strictly from this user's records (Customer + Employee)
    cur_start_dt = now_dt - timedelta(days=7)
    prev_start_dt = now_dt - timedelta(days=14)
    by_issue: Dict[str, List[dict]] = defaultdict(list)
    for r in joined_fb:
        if not _is_non_issue(r["issueType"]) and not r["issueType"].upper().startswith("MANUAL:") and not r["issueType"].upper().startswith("UNCERTAIN"):
            by_issue[r["canonicalCode"]].append(r)

    issue_categories = []
    for issue_code, rows in by_issue.items():
        tax_info = tax_lookup.get(issue_code, {})
        issue_label = rows[0]["canonicalLabel"]
        prio = compute_combined_priority(rows, canonical_code=issue_code, taxonomy_lookup=tax_lookup, now_dt=now_dt)
        stores_set = sorted({r["storeId"] for r in rows if r["storeId"]})
        unique_store_incidents = len({r["groupKey"] or f"SINGLE::{r['fb']['id']}" for r in rows})
        act_pct = round((sum(1 for r in rows if r["actionable"]) / len(rows)) * 100.0)
        cur_cnt = sum(1 for r in rows if r["dt"] >= cur_start_dt)
        prev_cnt = sum(1 for r in rows if prev_start_dt <= r["dt"] < cur_start_dt)
        trend_pct = round(((cur_cnt - prev_cnt) / prev_cnt) * 100.0, 1) if prev_cnt > 0 else 0.0
        sparkline = [
            sum(
                1
                for r in rows
                if (now_dt - timedelta(days=(w_back + 1) * 7)) <= r["dt"] < (now_dt - timedelta(days=w_back * 7))
            )
            for w_back in range(3, -1, -1)
        ]
        issue_categories.append(
            {
                "id": issue_code,
                "name": tax_info.get("name", issue_label),
                "department": tax_info.get("owner", rows[0]["department"]),
                "reports": len(rows),
                "customerReports": prio["customerReportCount"],
                "employeeReports": prio["employeeReportCount"],
                "uniqueStoreIncidents": unique_store_incidents,
                "previousReports": prev_cnt,
                "affectedStores": len(stores_set),
                "severity": prio["effectiveSeverity"],
                "combinedPriority": prio["combinedPriority"],
                "actionabilityPct": act_pct,
                "weeklyTrendPct": trend_pct,
                "sparkline": sparkline,
                "description": tax_info.get("description", issue_label),
                "sampleStoreIds": stores_set[:5],
                "evidenceQuotes": [
                    {
                        "storeId": r["storeId"] or "Store Unspecified",
                        "channel": r["channel"],
                        "sourceLabel": r["sourceLabel"],
                        "quote": str(r["fb"].get("feedback_text") or "")[:200],
                        "date": str(r["fb"].get("created_at") or "")[:10],
                    }
                    for r in rows[:4]
                ],
                "policyMandatoryHigh": tax_info.get("floor") == "high",
            }
        )
    issue_categories.sort(key=lambda c: c["reports"], reverse=True)

    # 4. Rising problems detected across unified customer + employee reports per store
    emerging_alerts = []
    idx = 1
    for gkey, rows in group_rows_map.items():
        sid = rows[0]["storeId"]
        canon_label = rows[0]["canonicalLabel"]
        canon_code = rows[0]["canonicalCode"]
        cur_rows = [r for r in rows if r["dt"] >= cur_start_dt]
        prev_rows = [r for r in rows if prev_start_dt <= r["dt"] < cur_start_dt]
        cur_cnt = len(cur_rows)
        prev_cnt = len(prev_rows)
        has_hist = prev_cnt > 0
        inc_pct = round(((cur_cnt - prev_cnt) / prev_cnt) * 100) if has_hist else 0

        if cur_cnt < 2 or (has_hist and inc_pct <= 0):
            continue

        prio = group_priority_map[gkey]
        max_sev = prio["effectiveSeverity"]
        reg = rows[0]["region"]
        dept = rows[0]["canonicalDepartment"] if rows[0]["canonicalDepartment"] in VALID_DEPARTMENTS else rows[0]["department"]
        daily_series = []
        for d_back in range(6, -1, -1):
            d_end = now_dt - timedelta(days=d_back)
            d_start = d_end - timedelta(days=1)
            day_cnt = sum(1 for r in rows if d_start <= r["dt"] < d_end)
            daily_series.append(
                {
                    "day": d_start.strftime("%b %d"),
                    "reports": day_cnt,
                    "baseline": round(prev_cnt / 7.0, 2) if has_hist else 0.0,
                }
            )

        emerging_alerts.append(
            {
                "id": f"USR-EMG-{idx:03d}",
                "storeId": sid,
                "storeName": rows[0]["storeName"],
                "city": reg.capitalize(),
                "region": reg,
                "issueName": canon_label,
                "previousWeekCount": prev_cnt,
                "currentWeekCount": cur_cnt,
                "increasePct": inc_pct,
                "severity": max_sev,
                "combinedPriority": prio["combinedPriority"],
                "combinedPriorityScore": prio["combinedPriorityScore"],
                "customerReportCount": prio["customerReportCount"],
                "employeeReportCount": prio["employeeReportCount"],
                "status": "Escalated" if max_sev in {"High", "Critical"} else "Emerging",
                "anomalyScore": round(prio["combinedPriorityScore"]),
                "firstDetectedDate": str(rows[-1]["fb"].get("created_at") or "")[:10],
                "estimatedRisk": (
                    "Regulatory & Safety Risk"
                    if prio.get("isSafetyPolicy")
                    else "Severe Operational Risk"
                    if max_sev in {"High", "Critical"}
                    else "Localized Store Risk"
                ),
                "suggestedDepartment": dept,
                "escalationRecommendation": (
                    f"{prio['customerReportCount']} customer + {prio['employeeReportCount']} employee report(s) "
                    f"for {canon_label} at {sid}. {prio['priorityRationale']}."
                ),
                "policyFlag": prio.get("policyFlag"),
                "mergedIncidentId": f"GRP-{sid}-{canon_code}",
                "dailySeries": daily_series,
                "hasHistoricalBaseline": has_hist,
                "evidenceSnippets": [
                    {
                        "channel": r["channel"],
                        "sourceLabel": r["sourceLabel"],
                        "language": "User Submitted",
                        "original": str(r["fb"].get("feedback_text") or "")[:200],
                        "normalized": str(r["fb"].get("feedback_text") or "")[:200],
                        "timestamp": str(r["fb"].get("created_at") or "").replace("T", " ")[:16],
                    }
                    for r in cur_rows[:6]
                ],
            }
        )
        idx += 1

    emerging_alerts.sort(key=lambda a: (-float(a.get("combinedPriorityScore") or 0), -a["currentWeekCount"]))

    # 5. Store-level grouped issues (both cross-source Customer + Employee & repeated reports at same store)
    dedup_clusters = []
    for gkey, rows in group_rows_map.items():
        if len(rows) < 2:
            continue
        sid = rows[0]["storeId"]
        canon_code = rows[0]["canonicalCode"]
        canon_label = rows[0]["canonicalLabel"]
        prio = group_priority_map[gkey]
        ch_list = sorted({r["channel"] for r in rows})
        dept = rows[0]["canonicalDepartment"] if rows[0]["canonicalDepartment"] in VALID_DEPARTMENTS else rows[0]["department"]
        dedup_clusters.append(
            {
                "mergedIncidentId": f"GRP-{sid}-{canon_code}",
                "canonicalIssue": canon_label,
                "storeId": sid,
                "storeName": rows[0]["storeName"],
                "region": rows[0]["region"],
                "department": dept,
                "severity": prio["effectiveSeverity"],
                "combinedPriority": prio["combinedPriority"],
                "combinedPriorityScore": prio["combinedPriorityScore"],
                "priorityRationale": prio["priorityRationale"],
                "customerReportCount": prio["customerReportCount"],
                "employeeReportCount": prio["employeeReportCount"],
                "matchedCount": len(rows),
                "similarityConfidence": 90.0 if prio["isCrossSourceCorroborated"] else 85.0,
                "firstReportedAt": str(rows[-1]["fb"].get("created_at") or "").replace("T", " ")[:16],
                "lastReportedAt": str(rows[0]["fb"].get("created_at") or "").replace("T", " ")[:16],
                "channels": ch_list,
                "sources": [
                    {
                        "id": str(r["fb"]["id"]),
                        "channel": r["channel"],
                        "reporterType": r["sourceLabel"],
                        "sourceDetail": r["sourceDetail"],
                        "language": "User Input",
                        "originalText": str(r["fb"].get("feedback_text") or "")[:200],
                        "normalizedText": str(r["fb"].get("feedback_text") or "")[:200],
                        "timestamp": str(r["fb"].get("created_at") or "").replace("T", " ")[:16],
                        "similarityToCanonical": 90.0,
                    }
                    for r in rows
                ],
            }
        )
    dedup_clusters.sort(key=lambda c: (-float(c.get("combinedPriorityScore") or 0), -c["matchedCount"]))

    return {
        "userId": user["id"],
        "isNewUser": len(joined_fb) == 0,
        "feedbackEntries": feedback_entries,
        "actionItems": action_items,
        "issueCategories": issue_categories,
        "emergingAlerts": emerging_alerts,
        "deduplicatedClusters": dedup_clusters,
    }


@app.get("/api/v1/shared/regional-reports")
def get_shared_regional_reports(authorization: Optional[str] = Header(default=None)) -> dict:
    """Authorized shared store reports (chain-wide reference dataset, kept separate from user records)."""
    _require_authenticated_user(authorization)
    s = _load_shared_summary()
    return {
        "scope": "shared_chain_reports",
        "regionalReports": s["regionalReports"],
        "storeMapNodes": s["storeMapNodes"],
        "regionalHeatmap": s["regionalHeatmap"],
    }


@app.get("/api/v1/shared/reference")
def get_shared_reference(authorization: Optional[str] = Header(default=None)) -> dict:
    """Authorized AI model evaluation metrics & store/taxonomy reference data."""
    token, user = _require_authenticated_user(authorization)
    s = _load_shared_summary()
    auth_role, _ = _resolve_authenticated_role(user, token)
    try:
        user_recs = fetch_user_supabase_records(token, user["id"], auth_role=auth_role)
        user_fb_count = len(user_recs["feedback_records"])
    except SupabaseRLSBlockedError:
        user_fb_count = 0

    return {
        "scope": "authorized_reference",
        "evalSummary": {
            **s["evalSummary"],
            "userSubmissionsCount": user_fb_count,
        },
        "confusionMatrixSeverity": s.get("confusionMatrixSeverity"),
        "categoryEvalPerformance": s.get("categoryEvalPerformance", []),
        "realIncidentsEval": s.get("realIncidentsEval", []),
        "storeMapNodes": s["storeMapNodes"],
        "taxonomyCategories": s["issueCategories"],
    }


def _dispatch_high_severity_email(
    *,
    access_token: str,
    user_id: str,
    feedback_id: str,
    feedback_text: str,
    submitter_role: Optional[str],
    source_type: Optional[str],
    issue_category: str,
    severity: str,
    actionable: bool,
    store_id: Optional[str],
    store_name: Optional[str],
    region: Optional[str],
    department: str,
    submitted_at: str,
) -> Dict[str, Any]:
    """Send a high-severity alert email once per feedback_id and persist tracking in Supabase."""
    cache_key = (str(user_id), str(feedback_id))
    existing = fetch_email_notification_by_feedback_id(access_token, user_id, str(feedback_id))
    if not existing:
        with _EMAIL_NOTIF_LOCK:
            cached = _IN_MEMORY_EMAIL_NOTIFS.get(cache_key)
            existing = dict(cached) if cached else None
    if existing and str(existing.get("status") or "").lower() == "sent":
        return {
            "feedbackId": str(feedback_id),
            "status": "sent",
            "department": str(existing.get("assigned_department") or department),
            "recipientEmail": existing.get("recipient_email"),
            "recipientConfigured": bool(existing.get("recipient_email")),
            "missingEnvVar": None,
            "provider": existing.get("provider"),
            "messageId": existing.get("provider_message_id"),
            "error": None,
            "attempts": int(existing.get("attempts") or 1),
            "sentAt": existing.get("sent_at"),
            "duplicatePrevented": True,
        }

    def _cache_local(row_data: Dict[str, Any]) -> None:
        with _EMAIL_NOTIF_LOCK:
            _IN_MEMORY_EMAIL_NOTIFS[cache_key] = row_data

    canonical_dept, recipient_email, config_error = resolve_department_recipient(department)
    dept_label = canonical_dept or str(department)
    missing_env_var = DEPARTMENT_ENV_VARS.get(dept_label)
    attempts = int((existing or {}).get("attempts") or 0) + 1

    if config_error or not recipient_email:
        upsert_email_notification(
            access_token=access_token,
            user_id=user_id,
            feedback_id=str(feedback_id),
            assigned_department=dept_label,
            recipient_email=None,
            status="failed",
            error_message=config_error,
            attempts=attempts,
        )
        _cache_local(
            {
                "feedback_id": str(feedback_id),
                "assigned_department": dept_label,
                "recipient_email": None,
                "status": "failed",
                "provider": None,
                "provider_message_id": None,
                "error_message": config_error,
                "attempts": attempts,
                "sent_at": None,
            }
        )
        return {
            "feedbackId": str(feedback_id),
            "status": "failed",
            "department": dept_label,
            "recipientEmail": None,
            "recipientConfigured": False,
            "missingEnvVar": missing_env_var,
            "provider": None,
            "messageId": None,
            "error": config_error,
            "attempts": attempts,
            "sentAt": None,
            "duplicatePrevented": False,
        }

    subject, text_body, html_body = build_high_severity_email(
        feedback_id=str(feedback_id),
        feedback_text=feedback_text,
        submitter_role=submitter_role,
        source_type=source_type,
        issue_category=issue_category,
        severity=severity,
        actionable=actionable,
        store_id=store_id,
        store_name=store_name,
        region=region,
        department=dept_label,
        submitted_at=submitted_at,
    )

    upsert_email_notification(
        access_token=access_token,
        user_id=user_id,
        feedback_id=str(feedback_id),
        assigned_department=dept_label,
        recipient_email=recipient_email,
        status="pending",
        subject=subject,
        attempts=attempts,
    )

    send_res = send_email(
        recipient_email=recipient_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )

    if send_res.success:
        sent_at = datetime.now(timezone.utc).isoformat()
        upsert_email_notification(
            access_token=access_token,
            user_id=user_id,
            feedback_id=str(feedback_id),
            assigned_department=dept_label,
            recipient_email=recipient_email,
            status="sent",
            subject=subject,
            provider=send_res.provider,
            provider_message_id=send_res.message_id,
            error_message=None,
            attempts=attempts,
            sent_at=sent_at,
        )
        _cache_local(
            {
                "feedback_id": str(feedback_id),
                "assigned_department": dept_label,
                "recipient_email": recipient_email,
                "status": "sent",
                "provider": send_res.provider,
                "provider_message_id": send_res.message_id,
                "error_message": None,
                "attempts": attempts,
                "sent_at": sent_at,
            }
        )
        return {
            "feedbackId": str(feedback_id),
            "status": "sent",
            "department": dept_label,
            "recipientEmail": recipient_email,
            "recipientConfigured": True,
            "missingEnvVar": None,
            "provider": send_res.provider,
            "messageId": send_res.message_id,
            "error": None,
            "attempts": attempts,
            "sentAt": sent_at,
            "duplicatePrevented": False,
        }

    upsert_email_notification(
        access_token=access_token,
        user_id=user_id,
        feedback_id=str(feedback_id),
        assigned_department=dept_label,
        recipient_email=recipient_email,
        status="failed",
        subject=subject,
        provider=send_res.provider,
        error_message=send_res.error,
        attempts=attempts,
        sent_at=None,
    )
    _cache_local(
        {
            "feedback_id": str(feedback_id),
            "assigned_department": dept_label,
            "recipient_email": recipient_email,
            "status": "failed",
            "provider": send_res.provider,
            "provider_message_id": None,
            "error_message": send_res.error,
            "attempts": attempts,
            "sent_at": None,
        }
    )
    err_text = str(send_res.error or "")
    missing_provider_var = (
        "RESEND_API_KEY"
        if "RESEND_API_KEY" in err_text
        else "EMAIL_FROM"
        if "EMAIL_FROM" in err_text
        else None
    )
    return {
        "feedbackId": str(feedback_id),
        "status": "failed",
        "department": dept_label,
        "recipientEmail": recipient_email,
        "recipientConfigured": True,
        "missingEnvVar": missing_provider_var,
        "provider": send_res.provider,
        "messageId": None,
        "error": send_res.error,
        "attempts": attempts,
        "sentAt": None,
        "duplicatePrevented": False,
    }


@app.post("/api/v1/predict")
def predict_single_feedback(
    req: PredictRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict:
    """Run real Scikit-learn ML models and save to Supabase under verified user_id."""
    if not req.text or not req.text.strip():
        raise HTTPException(status_code=422, detail="Feedback text cannot be empty.")

    token = _extract_bearer_token(authorization)
    auth_user: Optional[Dict[str, Any]] = None
    auth_role: Optional[str] = None
    if token:
        try:
            auth_user = verify_user_jwt(token)
            auth_role, _ = _resolve_authenticated_role(auth_user, token)
        except SupabaseRLSBlockedError:
            auth_user = None
            auth_role = None

    ml_channel, source_type, validated_submitter_role = _normalize_source_and_role(req, auth_role)

    stores_df = _load_stores_df()
    taxonomy_df = pd.read_csv(DATA_DIR / "issue_taxonomy.csv", dtype=str)
    tax_lookup = _load_taxonomy_lookup()
    clean_req_store = normalize_store_id(req.store_id)

    row_df = pd.DataFrame(
        [
            {
                "feedback_id": "LIVE-001",
                "channel": ml_channel,
                "created_at": "2026-09-27T12:00:00",
                "store_id": clean_req_store,
                "rating": req.rating,
                "text": req.text,
            }
        ]
    )
    prediction_error: Optional[str] = None
    try:
        if not (MODEL_DIR / "issue_type_model.joblib").exists():
            raise RuntimeError("Trained ML models not found in models/.")
        pred = predict_single_with_confidence(row_df, stores_df, taxonomy_df, MODEL_DIR)
        suggested_id = pred.get("suggested_issue_type_id") or pred["issue_type_id"]
        tax_match = taxonomy_df[taxonomy_df["issue_type_id"] == suggested_id].iloc[0]
    except Exception as pred_exc:
        prediction_error = str(pred_exc)
        pred = {
            "issue_type_id": "UNCERTAIN",
            "suggested_issue_type_id": "UNCERTAIN",
            "severity": "medium",
            "actionable": 1,
            "confidence": 0.0,
            "is_low_confidence": True,
            "outcome_status": "prediction_failed",
        }
        suggested_id = "UNCERTAIN"
        tax_match = None

    recovered_raw = recover_store_ids(row_df, stores_df).iloc[0]
    resolved_sid = normalize_store_id(recovered_raw or clean_req_store) or None
    resolved_region = req.region.strip() if req.region and req.region.strip() else None
    if resolved_sid and not resolved_region:
        inferred_reg = infer_region_from_store_id(resolved_sid, stores_df)
        if inferred_reg:
            resolved_region = inferred_reg.capitalize()

    resolved_store_name: Optional[str] = resolve_store_name(resolved_sid, stores_df) if resolved_sid else None

    is_low_conf = bool(pred.get("is_low_confidence"))
    outcome_status = str(pred.get("outcome_status") or ("uncertain" if is_low_conf else "recognised"))
    outcome_message: Optional[str] = None
    if outcome_status == "prediction_failed":
        issue_name = "Needs Review (ML Processing Failed)"
        owner_fn = "Needs Manual Review"
        ui_dept = "Needs Manual Review"
        esc_rule = "Needs Manual Review"
        issue_label = "UNCERTAIN: Needs Review"
        outcome_message = (
            "Your feedback was preserved, but automated ML analysis encountered an error and "
            "flagged it for manual review."
        )
    elif outcome_status == "irrelevant":
        issue_name = "Non-Retail / Irrelevant Input"
        owner_fn = "None (not actionable)"
        ui_dept = "None (not actionable)"
        esc_rule = "No Action Needed"
        issue_label = "NI03: Spam / irrelevant"
        outcome_message = (
            "This feedback doesn't appear to describe a retail-related issue. "
            "Please submit feedback related to store operations, products, services or customer experience."
        )
    elif is_low_conf or outcome_status in {"uncertain", "new_retail_review"}:
        conf_val = float(pred.get("confidence") or 0.0)
        if outcome_status == "uncertain" and conf_val < 0.12:
            outcome_status = "irrelevant"
            issue_name = "Non-Retail / Irrelevant Input"
            owner_fn = "None (not actionable)"
            ui_dept = "None (not actionable)"
            esc_rule = "No Action Needed"
            issue_label = "NI03: Spam / irrelevant"
            outcome_message = (
                "This feedback doesn't appear to describe a retail-related issue. "
                "Please submit feedback related to store operations, products, services or customer experience."
            )
        else:
            outcome_status = "new_retail_review"
            outcome_message = (
                "This appears to be a retail-related issue, but we could not confidently match it "
                "to an existing category. It has been flagged for further review."
            )
            issue_name = "Needs Review"
            owner_fn = "Needs Manual Review"
            ui_dept = "Needs Manual Review"
            esc_rule = "Needs Manual Review"
            issue_label = "UNCERTAIN: Needs Review"
    else:
        issue_name = str(tax_match["issue_type"])
        owner_fn = str(tax_match["owner_function"])
        ui_dept = DEPT_TO_UI.get(owner_fn, owner_fn)
        esc_rule = escalation_rule_label(pred["severity"], tax_match["policy_severity_floor"])
        issue_label = f"{pred['issue_type_id']}: {issue_name}"

    canon_code, _, _, is_groupable = canonicalize_issue(issue_label, req.text, ui_dept, tax_lookup)
    store_group_key = build_store_group_key(resolved_sid or "", canon_code, is_groupable)
    src_info = classify_feedback_source(validated_submitter_role, ml_channel, source_type)

    response = {
        "outcome_status": outcome_status,
        "outcome_message": outcome_message,
        "issue_type_id": pred["issue_type_id"],
        "issue_name": issue_name,
        "owner_function": owner_fn,
        "department": ui_dept,
        "severity": pred["severity"],
        "actionable": int(pred["actionable"]),
        "confidence": pred["confidence"],
        "is_low_confidence": is_low_conf,
        "suggested_issue_type_id": suggested_id,
        "suggested_issue_name": str(tax_match["issue_type"]) if tax_match is not None else "Needs Review",
        "escalation_rule": esc_rule,
        "predictionError": prediction_error,
        "resolved_store_id": resolved_sid,
        "store_name": resolved_store_name or "Store Unspecified",
        "store_identification_required": not bool(resolved_sid),
        "resolved_region": resolved_region,
        "canonical_issue_id": canon_code,
        "store_group_key": store_group_key,
        "submitter_role": validated_submitter_role,
        "source_type": source_type,
        "source_group": src_info["sourceGroup"],
        "source_label": src_info["sourceBadge"],
        "customer_safe": False,
        "savedToSupabase": False,
        "queuedForStoreSync": False,
        "storageError": None,
        "supabaseIds": None,
        "emailNotification": None,
    }

    if req.save_to_supabase and outcome_status != "irrelevant":
        try:
            user = (auth_user or verify_user_jwt(token)) if token else None
            if token and user:
                upsert_profile(token, user)
            saved = save_feedback_prediction_and_action(
                access_token=token,
                user_id=user["id"] if user else None,
                feedback_text=req.text,
                source=ml_channel,
                store_id=resolved_sid,
                region=resolved_region,
                issue_type=issue_label,
                severity=str(pred["severity"]).capitalize(),
                actionable=int(pred["actionable"]),
                department=ui_dept,
                confidence=float(pred["confidence"]),
                action_description=f"Review {issue_label} for {resolved_sid or 'store/digital'} ({esc_rule}).",
                submitter_role=validated_submitter_role if user else "customer",
                source_type=source_type,
                rating=req.rating,
                priority=esc_rule,
                model_version="rt05-tfidf-v1",
                prediction_status="failed" if prediction_error else ("low_confidence" if is_low_conf else "success"),
                feedback_status="Needs Review" if (is_low_conf or prediction_error) else ("Routed" if int(pred["actionable"]) == 1 else "Logged"),
                canonical_issue_id=canon_code,
                store_group_key=store_group_key,
                auth_role=auth_role,
            )
            response["savedToSupabase"] = True
            fb_id = saved["feedback_record"]["id"]
            response["supabaseIds"] = {
                "feedback_id": fb_id,
                "prediction_id": saved["ml_prediction"]["id"],
                "action_id": saved["action_item"]["id"] if saved.get("action_item") else None,
            }

            if token and user and should_trigger_high_severity_email(outcome_status, pred["severity"], ui_dept):
                submitted_at = str(
                    saved["feedback_record"].get("created_at") or datetime.now(timezone.utc).isoformat()
                )
                response["emailNotification"] = _dispatch_high_severity_email(
                    access_token=token,
                    user_id=user["id"],
                    feedback_id=str(fb_id),
                    feedback_text=req.text,
                    submitter_role=validated_submitter_role,
                    source_type=source_type,
                    issue_category=issue_label,
                    severity=str(pred["severity"]).capitalize(),
                    actionable=bool(int(pred["actionable"]) == 1),
                    store_id=resolved_sid,
                    store_name=resolved_store_name,
                    region=resolved_region,
                    department=ui_dept,
                    submitted_at=submitted_at,
                )
        except SupabaseRLSBlockedError as exc:
            if not token and exc.status_code in {401, 403}:
                qid = _enqueue_public_customer_feedback(
                    {
                        "feedback_text": req.text,
                        "source": ml_channel,
                        "source_type": source_type,
                        "store_id": resolved_sid,
                        "region": resolved_region,
                        "rating": req.rating,
                        "issue_type": issue_label,
                        "severity": str(pred["severity"]).capitalize(),
                        "actionable": int(pred["actionable"]),
                        "department": ui_dept,
                        "confidence": float(pred["confidence"]),
                        "action_description": f"Review {issue_label} for {resolved_sid or 'store/digital'} ({esc_rule}).",
                        "priority": esc_rule,
                        "model_version": "rt05-tfidf-v1",
                        "prediction_status": "failed" if prediction_error else ("low_confidence" if is_low_conf else "success"),
                        "feedback_status": "Needs Review" if (is_low_conf or prediction_error) else ("Routed" if int(pred["actionable"]) == 1 else "Logged"),
                        "canonical_issue_id": canon_code,
                        "store_group_key": store_group_key,
                    }
                )
                response["queuedForStoreSync"] = True
                response["storageError"] = None
                response["supabaseIds"] = {
                    "feedback_id": qid,
                    "prediction_id": f"pred-{qid}",
                    "action_id": None,
                }
            else:
                response["storageError"] = str(exc)

    if auth_role == "customer":
        notif = response.get("emailNotification")
        if outcome_status == "irrelevant":
            confirm_msg = (
                "Thank you for reaching out. Your message did not appear to describe a store or product issue, "
                "so it was not forwarded to a store department."
            )
        elif notif:
            if notif.get("status") == "sent":
                confirm_msg = (
                    "Thank you for your feedback! Your urgent issue has been received and forwarded "
                    "to the responsible store team for priority review."
                )
            else:
                confirm_msg = (
                    "Thank you for your feedback! Your message has been saved to our system, though "
                    "urgent email forwarding could not be completed at this moment."
                )
        elif response["savedToSupabase"]:
            confirm_msg = "Thank you for your feedback! Our store team has received your message and will review it shortly."
        else:
            confirm_msg = "Thank you for your feedback! We received your message."

        return {
            "customer_safe": True,
            "confirmation_message": confirm_msg,
            "emailRouted": bool(notif and notif.get("status") == "sent"),
            "submitter_role": "customer",
            "source_type": source_type,
            "resolved_store_id": resolved_sid,
            "store_identification_required": not bool(resolved_sid),
            "resolved_region": resolved_region,
            "savedToSupabase": response["savedToSupabase"],
            "storageError": response["storageError"],
            "supabaseIds": (
                {"feedback_id": response["supabaseIds"]["feedback_id"]}
                if response.get("supabaseIds")
                else None
            ),
        }

    return response


@app.get("/api/v1/auth/role")
def get_auth_role(authorization: Optional[str] = Header(default=None)) -> dict:
    """Return the verified user's role and optional department from JWT/profile."""
    token, user = _require_authenticated_user(authorization)
    role, dept = _resolve_authenticated_role(user, token)
    return {"role": role, "department": dept}


@app.get("/api/v1/taxonomy")
def get_issue_taxonomy() -> dict:
    """Return the full issue taxonomy with mapped UI departments."""
    lookup = _load_taxonomy_lookup()
    items = [
        {
            "issueTypeId": k,
            "name": v["name"],
            "description": v["description"],
            "department": v["owner"],
            "severityFloor": v["floor"].capitalize(),
        }
        for k, v in lookup.items()
    ]
    return {"items": items}


@app.post("/api/v1/supabase/profile")
def sync_supabase_profile(authorization: Optional[str] = Header(default=None)) -> dict:
    token, user = _require_authenticated_user(authorization)
    try:
        profile = upsert_profile(token, user)
        return {"status": "ok", "profile": profile}
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.get("/api/v1/supabase/records")
def get_supabase_records(authorization: Optional[str] = Header(default=None)) -> dict:
    token, user = _require_authenticated_user(authorization)
    auth_role, _ = _resolve_authenticated_role(user, token)
    try:
        return fetch_user_supabase_records(token, user["id"], auth_role=auth_role)
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.patch("/api/v1/supabase/actions/{action_id}")
def patch_supabase_action(
    action_id: str,
    req: ActionPatchRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict:
    token, user = _require_authenticated_user(authorization)
    auth_role, _ = _resolve_authenticated_role(user, token)
    try:
        ids_to_update = [action_id]
        for extra_id in req.grouped_action_ids or []:
            if str(extra_id) and str(extra_id) not in ids_to_update:
                ids_to_update.append(str(extra_id))
        updated = None
        for aid in ids_to_update:
            res = update_action_item_status(
                token,
                user_id=user["id"],
                action_id=aid,
                status=req.status,
                assigned_department=req.assigned_department,
                assigned_to=req.assigned_to,
                resolution_notes=req.resolution_notes,
                auth_role=auth_role,
            )
            if aid == action_id:
                updated = res
        return {"status": "ok", "action_item": updated}
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.get("/api/v1/supabase/settings")
def get_supabase_settings(authorization: Optional[str] = Header(default=None)) -> dict:
    token, user = _require_authenticated_user(authorization)
    settings = fetch_workspace_settings(token, user["id"])
    return {"settings": settings}


@app.put("/api/v1/supabase/settings")
def put_supabase_settings(
    payload: Dict[str, Any],
    authorization: Optional[str] = Header(default=None),
) -> dict:
    token, user = _require_authenticated_user(authorization)
    try:
        saved = upsert_workspace_settings(token, user["id"], payload)
        return {"status": "ok", "settings": saved}
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.get("/api/v1/notifications/config-status")
def get_notifications_config_status(authorization: Optional[str] = Header(default=None)) -> dict:
    """Return non-sensitive email & department recipient configuration status for internal users."""
    token, user = _require_authenticated_user(authorization)
    role, _ = _resolve_authenticated_role(user, token)
    if role == "customer":
        raise HTTPException(status_code=403, detail="Internal configuration status is restricted.")

    is_manager = role == "manager"
    status = get_email_config_status(include_recipients=is_manager)

    # Hydrate from Supabase manager table if any dept recipient is unset locally in .env
    if is_manager:
        depts = status.get("departments", [])
        if any(not d.get("directConfigured") for d in depts):
            supa_map = fetch_department_email_settings_from_supabase(token, user["id"])
            if supa_map:
                missing_fill = {
                    d["department"]: supa_map[d["department"]]
                    for d in depts
                    if not d.get("directConfigured") and supa_map.get(d["department"])
                }
                if missing_fill:
                    try:
                        _, status = save_department_email_config(missing_fill)
                    except ValueError:
                        pass

    return status


@app.put("/api/v1/notifications/department-emails")
def update_department_email_settings(
    req: DepartmentEmailsUpdateRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict:
    """Validate and securely store department email recipients on the backend."""
    token, user = _require_authenticated_user(authorization)
    role, _ = _resolve_authenticated_role(user, token)
    if role != "manager":
        raise HTTPException(status_code=403, detail="Only managers can configure department email recipients.")

    try:
        kwargs: Dict[str, Any] = {}
        if req.test_mode is not None:
            kwargs["email_test_mode"] = req.test_mode
        if req.alert_test_email is not None:
            kwargs["alert_test_email"] = req.alert_test_email
        normalized, updated_status = save_department_email_config(req.emails, **kwargs)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    saved_to_supabase = upsert_department_email_settings_in_supabase(token, user["id"], normalized)
    return {
        "status": "ok",
        "savedToBackendEnv": True,
        "savedToSupabase": saved_to_supabase,
        "config": updated_status,
    }


@app.post("/api/v1/notifications/retry-failed")
def retry_all_failed_email_notifications(authorization: Optional[str] = Header(default=None)) -> dict:
    """Retry all failed/pending high-severity email notifications for the authenticated user without duplicating sent emails."""
    token, user = _require_authenticated_user(authorization)
    auth_role, _ = _resolve_authenticated_role(user, token)
    try:
        raw_records = fetch_user_supabase_records(token, user["id"], auth_role=auth_role)
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    raw_records = _sync_and_merge_public_customer_queue(token, user["id"], auth_role, raw_records)

    pred_by_fb = {
        str(p.get("feedback_id")): p for p in raw_records.get("ml_predictions", []) if p.get("feedback_id") is not None
    }
    notif_by_fb = {
        str(n.get("feedback_id")): n for n in raw_records.get("email_notifications", []) if n.get("feedback_id") is not None
    }
    with _EMAIL_NOTIF_LOCK:
        for (uid, fb_key), cached_row in _IN_MEMORY_EMAIL_NOTIFS.items():
            if uid == str(user["id"]) and fb_key not in notif_by_fb:
                notif_by_fb[fb_key] = cached_row

    stores_df = (
        pd.read_csv(DATA_DIR / "store_master.csv", dtype=str)
        if (DATA_DIR / "store_master.csv").exists()
        else None
    )

    retried = 0
    sent_count = 0
    failed_count = 0
    last_error: Optional[str] = None
    updated: List[Dict[str, Any]] = []

    for fb_row in raw_records.get("feedback_records", []):
        fb_id = str(fb_row.get("id") or "")
        if not fb_id:
            continue
        existing = notif_by_fb.get(fb_id)
        if existing and str(existing.get("status") or "").lower() == "sent":
            continue
        pred_row = pred_by_fb.get(fb_id)
        if not pred_row:
            continue
        issue_type = str(pred_row.get("issue_type") or "")
        dept = str(pred_row.get("department") or "")
        sev = str(pred_row.get("severity") or "")
        outcome = (
            "irrelevant"
            if _is_non_issue(issue_type)
            else "new_retail_review"
            if issue_type.upper().startswith("UNCERTAIN") or dept == "Needs Manual Review"
            else "recognised"
        )
        if not should_trigger_high_severity_email(outcome, sev, dept):
            continue

        if retried > 0:
            time.sleep(0.55)

        store_id = _norm_store_id(fb_row.get("store_id")) or None
        store_name: Optional[str] = None
        if store_id and stores_df is not None:
            sm_match = stores_df[stores_df["store_id"].str.upper() == store_id.upper()]
            if not sm_match.empty and "store_name" in sm_match.columns:
                val = str(sm_match["store_name"].iloc[0] or "").strip()
                if val:
                    store_name = val

        res = _dispatch_high_severity_email(
            access_token=token,
            user_id=user["id"],
            feedback_id=fb_id,
            feedback_text=str(fb_row.get("feedback_text") or ""),
            submitter_role=fb_row.get("submitter_role"),
            source_type=fb_row.get("source_type") or fb_row.get("source"),
            issue_category=str(pred_row.get("issue_type") or "High Severity Issue"),
            severity=sev,
            actionable=bool(pred_row.get("actionable")),
            store_id=store_id,
            store_name=store_name,
            region=fb_row.get("region"),
            department=normalize_department(dept) or dept,
            submitted_at=str(fb_row.get("created_at") or datetime.now(timezone.utc).isoformat()),
        )
        retried += 1
        updated.append(res)
        if res.get("status") == "sent":
            sent_count += 1
        else:
            failed_count += 1
            if not last_error and res.get("error"):
                last_error = str(res["error"])

    return {
        "status": "ok",
        "retried": retried,
        "sent": sent_count,
        "failed": failed_count,
        "lastError": last_error,
        "results": updated,
    }


@app.post("/api/v1/notifications/{feedback_id}/retry")
def retry_high_severity_email_notification(
    feedback_id: str,
    authorization: Optional[str] = Header(default=None),
) -> dict:
    """Safely retry a failed/pending high-severity email notification without duplicating sent emails."""
    token, user = _require_authenticated_user(authorization)
    auth_role, _ = _resolve_authenticated_role(user, token)
    try:
        raw_records = fetch_user_supabase_records(token, user["id"], auth_role=auth_role)
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    raw_records = _sync_and_merge_public_customer_queue(token, user["id"], auth_role, raw_records)

    fb_row = next(
        (r for r in raw_records.get("feedback_records", []) if str(r.get("id")) == str(feedback_id)),
        None,
    )
    if not fb_row:
        raise HTTPException(status_code=404, detail="Feedback record not found for this user.")

    pred_row = next(
        (p for p in raw_records.get("ml_predictions", []) if str(p.get("feedback_id")) == str(feedback_id)),
        None,
    )
    if not pred_row:
        raise HTTPException(status_code=404, detail="ML prediction not found for this feedback.")

    issue_type = str(pred_row.get("issue_type") or "")
    dept = str(pred_row.get("department") or "")
    sev = str(pred_row.get("severity") or "")
    outcome = (
        "irrelevant"
        if _is_non_issue(issue_type)
        else "new_retail_review"
        if issue_type.upper().startswith("UNCERTAIN") or dept == "Needs Manual Review"
        else "recognised"
    )
    if not should_trigger_high_severity_email(outcome, sev, dept):
        raise HTTPException(
            status_code=400,
            detail="Email notifications are only triggered for high-severity recognised department issues.",
        )

    store_id = _norm_store_id(fb_row.get("store_id")) or None
    store_name: Optional[str] = None
    if store_id and (DATA_DIR / "store_master.csv").exists():
        stores_df = pd.read_csv(DATA_DIR / "store_master.csv", dtype=str)
        sm_match = stores_df[stores_df["store_id"].str.upper() == store_id.upper()]
        if not sm_match.empty and "store_name" in sm_match.columns:
            val = str(sm_match["store_name"].iloc[0] or "").strip()
            if val:
                store_name = val

    result = _dispatch_high_severity_email(
        access_token=token,
        user_id=user["id"],
        feedback_id=str(feedback_id),
        feedback_text=str(fb_row.get("feedback_text") or ""),
        submitter_role=fb_row.get("submitter_role"),
        source_type=fb_row.get("source_type") or fb_row.get("source"),
        issue_category=str(pred_row.get("issue_type") or "High Severity Issue"),
        severity=sev,
        actionable=bool(pred_row.get("actionable")),
        store_id=store_id,
        store_name=store_name,
        region=fb_row.get("region"),
        department=normalize_department(dept) or dept,
        submitted_at=str(fb_row.get("created_at") or datetime.now(timezone.utc).isoformat()),
    )
    return {"status": "ok", "emailNotification": result}
