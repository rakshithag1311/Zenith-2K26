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
    text: str = Field(..., min_length=1, description="Customer or staff feedback text")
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


def _norm_region(raw: Any) -> str:
    val = str(raw or "").strip().lower()
    return val if val in {"south", "west", "north", "east", "central"} else "south"


VALID_DEPARTMENTS = {"Store Operations", "Supply Chain", "Merchandising", "Digital", "HR"}

# In-process fallback cache per (user_id, feedback_id) when email_notifications table is absent in Supabase.
_EMAIL_NOTIF_LOCK = threading.Lock()
_IN_MEMORY_EMAIL_NOTIFS: Dict[tuple[str, str], Dict[str, Any]] = {}


def _norm_store_id(raw: Any) -> str:
    val = str(raw or "").strip()
    if val.upper() in {"UNASSIGNED", "STORE", "NONE", "NULL"}:
        return ""
    return val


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
        joined_feedback.append(
            {
                "fb": fb,
                "pred": pred,
                "dt": _parse_iso_dt(fb.get("created_at")),
                "region": _norm_region(fb.get("region")),
                "channel": CHANNEL_TO_UI.get(str(fb.get("source") or ""), "Online Reviews"),
                "issueType": issue_type,
                "department": dept,
                "severity": _norm_sev((pred or {}).get("severity")),
                "actionable": bool((pred or {}).get("actionable")),
                "confidence": float((pred or {}).get("confidence") or 0.9),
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
    return {
        "status": "ok",
        "modelsReady": all(
            (MODEL_DIR / f).exists()
            for f in ("issue_type_model.joblib", "severity_model.joblib", "actionable_model.joblib")
        ),
        "authIsolation": "enabled",
    }


@app.get("/api/v1/overview")
def get_user_overview(
    region: str = "all",
    dateRange: str = "7d",
    authorization: Optional[str] = Header(default=None),
) -> dict:
    """Return overview KPIs and charts strictly for the authenticated user."""
    token, user = _require_authenticated_user(authorization)
    try:
        raw_records = fetch_user_supabase_records(token, user["id"])
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    joined_fb, joined_act = _build_user_records_joined(raw_records)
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

    cur_issues = [r for r in cur if not _is_non_issue(r["issueType"])]
    prev_issues = [r for r in prev if not _is_non_issue(r["issueType"])]

    total_fb = len(cur)
    prev_fb = len(prev)
    issues_cnt = len(cur_issues)
    prev_issues_cnt = len(prev_issues)

    high_cnt = sum(1 for r in cur_issues if r["severity"] in {"High", "Critical"})
    prev_high_cnt = sum(1 for r in prev_issues if r["severity"] in {"High", "Critical"})

    act_pct = round((sum(1 for r in cur if r["actionable"]) / total_fb) * 100.0, 1) if total_fb else 0.0
    prev_act_pct = round((sum(1 for r in prev if r["actionable"]) / prev_fb) * 100.0, 1) if prev_fb else 0.0

    # Store+issue spikes within this user's own submissions (>= 2 reports)
    store_issue_counts = Counter(
        (str(r["fb"].get("store_id") or ""), r["issueType"])
        for r in cur_issues
        if r["fb"].get("store_id")
    )
    emerging_cnt = sum(1 for _, c in store_issue_counts.items() if c >= 2)

    open_actions = [
        a
        for a in joined_act
        if str(a["act"].get("status") or "") not in {"Resolved", "Rejected"}
        and (reg_filter == "all" or _norm_region((a["fb"] or {}).get("region")) == reg_filter)
    ]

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
        sub = [r for r in cur_issues if r["department"] == dept]
        cnt = len(sub)
        departments.append(
            {
                "department": dept,
                "issues": cnt,
                "highSeverity": sum(1 for r in sub if r["severity"] in {"High", "Critical"}),
                "actionablePct": round((sum(1 for r in sub if r["actionable"]) / cnt) * 100.0) if cnt else 0,
                "avgResolutionHrs": 0,
            }
        )

    sev_order = ["Critical", "High", "Medium", "Low"]
    severity_breakdown = []
    for sev in sev_order:
        cnt = sum(1 for r in cur_issues if r["severity"] == sev)
        prev_cnt = sum(1 for r in prev_issues if r["severity"] == sev)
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

    # Weekly trend across user's last 4 weeks
    weekly_trend = []
    for w_back in range(3, -1, -1):
        w_end = now - timedelta(days=w_back * 7)
        w_start = w_end - timedelta(days=7)
        w_iss = [
            r
            for r in joined_fb
            if w_start <= r["dt"] < w_end
            and not _is_non_issue(r["issueType"])
            and (reg_filter == "all" or r["region"] == reg_filter)
        ]
        weekly_trend.append(
            {
                "week": "Current Week" if w_back == 0 else f"-{w_back}w",
                "issues": len(w_iss),
                "highSeverity": sum(1 for r in w_iss if r["severity"] in {"High", "Critical"}),
                "sentiment": 70 if len(w_iss) == 0 else max(30, 80 - len(w_iss) * 4),
                "forecast": len(w_iss) if w_back == 0 else None,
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
        "issuesDetected": issues_cnt,
        "issuesDetectedDeltaPct": _pct_delta(issues_cnt, prev_issues_cnt),
        "highSeverityIssues": high_cnt,
        "highSeverityDeltaPct": _pct_delta(high_cnt, prev_high_cnt),
        "actionablePct": act_pct,
        "actionableDeltaPts": round(act_pct - prev_act_pct, 1),
        "emergingIssues": emerging_cnt,
        "emergingDeltaCount": emerging_cnt,
        "escalationsThisWeek": len(open_actions),
        "escalationsDeltaPct": 0.0,
        "channels": channels,
        "departments": departments,
        "severityBreakdown": severity_breakdown,
        "weeklyTrend": weekly_trend,
    }


@app.get("/api/v1/dashboard")
def get_user_dashboard(authorization: Optional[str] = Header(default=None)) -> dict:
    """Return user-isolated feedback, predictions, categories, rising problems, and actions."""
    token, user = _require_authenticated_user(authorization)
    try:
        raw_records = fetch_user_supabase_records(token, user["id"])
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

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

    action_by_fb: Dict[str, Dict[str, Any]] = {}
    for item in joined_act:
        fb_obj = item.get("fb")
        if fb_obj and fb_obj.get("id") is not None:
            fb_key = str(fb_obj["id"])
            if fb_key not in action_by_fb:
                action_by_fb[fb_key] = item["act"]

    # 1. Feedback entries strictly belonging to this user
    feedback_entries = []
    for r in joined_fb:
        fb = r["fb"]
        conf_pct = round(r["confidence"] * 100) if r["confidence"] <= 1.0 else round(r["confidence"])
        sid = _norm_store_id(fb.get("store_id"))
        linked_act = action_by_fb.get(str(fb["id"]))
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
                "storeId": sid,
                "storeName": f"Store {sid}" if sid else "Store Unspecified",
                "region": r["region"],
                "language": "Auto-Detected",
                "originalText": str(fb.get("feedback_text") or ""),
                "normalizedText": str(fb.get("feedback_text") or ""),
                "issueCategory": r["issueType"],
                "department": effective_dept,
                "assignedDepartment": effective_dept if effective_dept in VALID_DEPARTMENTS else None,
                "assignedOwner": assigned_owner,
                "assignmentStatus": assignment_status,
                "actionId": act_id,
                "actionStatus": act_status,
                "severity": r["severity"],
                "actionable": r["actionable"],
                "verified": effective_dept != "Needs Manual Review",
                "confidence": conf_pct,
                "sentimentScore": -0.5 if r["actionable"] else 0.2,
                "policyFlag": None,
                "emailNotification": _format_notif_summary(
                    notif_by_fb.get(str(fb["id"])),
                    feedback_id=str(fb["id"]),
                    issue_type=r["issueType"],
                    severity=r["severity"],
                    department=effective_dept,
                ),
            }
        )

    # 2. Action items strictly belonging to this user
    action_items = []
    for item in joined_act:
        act = item["act"]
        pred = item["pred"] or {}
        fb = item["fb"] or {}
        sev = _norm_sev(pred.get("severity"))
        raw_act_dept = str(act.get("assigned_department") or pred.get("department") or "").strip()
        dept = _norm_dept(raw_act_dept)
        conf_raw = float(pred.get("confidence") or 0.9)
        conf_pct = round(conf_raw * 100) if conf_raw <= 1.0 else round(conf_raw)
        sid = _norm_store_id(fb.get("store_id"))
        assigned_owner, clean_desc, res_notes = _resolve_action_assignment(act, dept)
        action_items.append(
            {
                "id": str(act["id"]),
                "issueTitle": str(pred.get("issue_type") or "Customer Feedback Task"),
                "description": str(fb.get("feedback_text") or clean_desc),
                "storeId": sid,
                "storeName": f"Store {sid}" if sid else "Store Unspecified",
                "region": _norm_region(fb.get("region")),
                "severity": sev,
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
                "createdAt": str(act.get("created_at") or "").replace("T", " ")[:16],
                "updatedAt": str(act.get("updated_at") or act.get("created_at") or "").replace("T", " ")[:16],
                "confidence": conf_pct,
                "verified": dept != "Needs Manual Review",
                "policyFlag": None,
                "evidenceCount": 1,
                "evidenceSummary": [str(fb.get("feedback_text") or clean_desc)],
                "recommendedAction": clean_desc,
                "resolutionNotes": res_notes or None,
                "feedbackId": str(fb.get("id")) if fb.get("id") is not None else None,
                "emailNotification": (
                    _format_notif_summary(
                        notif_by_fb.get(str(fb.get("id"))),
                        feedback_id=str(fb.get("id")),
                        issue_type=str(pred.get("issue_type") or ""),
                        severity=sev,
                        department=dept,
                    )
                    if fb.get("id") is not None
                    else None
                ),
            }
        )

    # 3. Problem categories aggregated strictly from this user's records
    by_issue: Dict[str, List[dict]] = defaultdict(list)
    for r in joined_fb:
        if not _is_non_issue(r["issueType"]):
            by_issue[r["issueType"]].append(r)

    issue_categories = []
    for issue_label, rows in by_issue.items():
        issue_code = issue_label.split(":", 1)[0].strip()
        tax_info = tax_lookup.get(issue_code, {})
        max_sev = max((r["severity"] for r in rows), key=lambda s: SEVERITY_RANK.get(s.lower(), 0))
        stores_set = sorted({str(r["fb"].get("store_id")) for r in rows if r["fb"].get("store_id")})
        act_pct = round((sum(1 for r in rows if r["actionable"]) / len(rows)) * 100.0)
        issue_categories.append(
            {
                "id": issue_code,
                "name": tax_info.get("name", issue_label),
                "department": tax_info.get("owner", rows[0]["department"]),
                "reports": len(rows),
                "previousReports": 0,
                "affectedStores": len(stores_set) or 1,
                "severity": max_sev,
                "actionabilityPct": act_pct,
                "weeklyTrendPct": 0.0,
                "sparkline": [0, 0, 0, len(rows)],
                "description": tax_info.get("description", issue_label),
                "sampleStoreIds": stores_set[:5],
                "evidenceQuotes": [
                    {
                        "storeId": _norm_store_id(r["fb"].get("store_id")) or "Store Unspecified",
                        "channel": r["channel"],
                        "quote": str(r["fb"].get("feedback_text") or "")[:200],
                        "date": str(r["fb"].get("created_at") or "")[:10],
                    }
                    for r in rows[:3]
                ],
                "policyMandatoryHigh": tax_info.get("floor") == "high",
            }
        )
    issue_categories.sort(key=lambda c: c["reports"], reverse=True)

    # 4. Rising problems detected strictly within this user's submissions (>=2 reports for same store+issue)
    by_store_issue: Dict[tuple[str, str], List[dict]] = defaultdict(list)
    for r in joined_fb:
        sid = str(r["fb"].get("store_id") or "").strip()
        if sid and not _is_non_issue(r["issueType"]):
            by_store_issue[(sid, r["issueType"])].append(r)

    emerging_alerts = []
    idx = 1
    for (sid, issue_label), rows in by_store_issue.items():
        if len(rows) < 2:
            continue
        max_sev = max((r["severity"] for r in rows), key=lambda s: SEVERITY_RANK.get(s.lower(), 0))
        reg = rows[0]["region"]
        dept = rows[0]["department"]
        emerging_alerts.append(
            {
                "id": f"USR-EMG-{idx:03d}",
                "storeId": sid,
                "storeName": f"Store {sid}",
                "city": reg.capitalize(),
                "region": reg,
                "issueName": issue_label,
                "previousWeekCount": 0,
                "currentWeekCount": len(rows),
                "increasePct": len(rows) * 100,
                "severity": max_sev,
                "status": "Escalated" if max_sev in {"High", "Critical"} else "Emerging",
                "anomalyScore": min(98, 65 + len(rows) * 10),
                "firstDetectedDate": str(rows[-1]["fb"].get("created_at") or "")[:10],
                "estimatedRisk": "Localized Store Risk",
                "suggestedDepartment": dept,
                "escalationRecommendation": f"{len(rows)} reports submitted for {issue_label} at {sid}. Review with {dept}.",
                "policyFlag": None,
                "dailySeries": [{"day": "Today", "reports": len(rows), "baseline": 0.2}],
                "evidenceSnippets": [
                    {
                        "channel": r["channel"],
                        "language": "User Submitted",
                        "original": str(r["fb"].get("feedback_text") or "")[:200],
                        "normalized": str(r["fb"].get("feedback_text") or "")[:200],
                        "timestamp": str(r["fb"].get("created_at") or "").replace("T", " ")[:16],
                    }
                    for r in rows[:4]
                ],
            }
        )
        idx += 1

    # 5. Cross-channel clusters strictly within this user's submissions
    dedup_clusters = []
    c_idx = 1
    for (sid, issue_label), rows in by_store_issue.items():
        ch_list = sorted({r["channel"] for r in rows})
        if len(ch_list) < 2:
            continue
        max_sev = max((r["severity"] for r in rows), key=lambda s: SEVERITY_RANK.get(s.lower(), 0))
        dedup_clusters.append(
            {
                "mergedIncidentId": f"USR-INC-{c_idx:04d}",
                "canonicalIssue": issue_label,
                "storeId": sid,
                "storeName": f"Store {sid}",
                "region": rows[0]["region"],
                "department": rows[0]["department"],
                "severity": max_sev,
                "matchedCount": len(rows),
                "similarityConfidence": 85.0,
                "firstReportedAt": str(rows[-1]["fb"].get("created_at") or "").replace("T", " ")[:16],
                "lastReportedAt": str(rows[0]["fb"].get("created_at") or "").replace("T", " ")[:16],
                "channels": ch_list,
                "sources": [
                    {
                        "id": str(r["fb"]["id"]),
                        "channel": r["channel"],
                        "reporterType": "Submitted Feedback",
                        "language": "User Input",
                        "originalText": str(r["fb"].get("feedback_text") or "")[:200],
                        "normalizedText": str(r["fb"].get("feedback_text") or "")[:200],
                        "timestamp": str(r["fb"].get("created_at") or "").replace("T", " ")[:16],
                        "similarityToCanonical": 85.0,
                    }
                    for r in rows
                ],
            }
        )
        c_idx += 1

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
    try:
        user_recs = fetch_user_supabase_records(token, user["id"])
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
    if not (MODEL_DIR / "issue_type_model.joblib").exists():
        raise HTTPException(status_code=503, detail="Trained ML models not found in models/.")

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

    stores_df = pd.read_csv(DATA_DIR / "store_master.csv", dtype=str)
    taxonomy_df = pd.read_csv(DATA_DIR / "issue_taxonomy.csv", dtype=str)

    row_df = pd.DataFrame(
        [
            {
                "feedback_id": "LIVE-001",
                "channel": ml_channel,
                "created_at": "2026-09-27T12:00:00",
                "store_id": req.store_id or "",
                "rating": req.rating,
                "text": req.text,
            }
        ]
    )
    pred = predict_single_with_confidence(row_df, stores_df, taxonomy_df, MODEL_DIR)
    suggested_id = pred.get("suggested_issue_type_id") or pred["issue_type_id"]
    tax_match = taxonomy_df[taxonomy_df["issue_type_id"] == suggested_id].iloc[0]

    resolved_sid = recover_store_ids(row_df, stores_df).iloc[0] or req.store_id or None
    resolved_region = req.region
    if resolved_sid and not resolved_region:
        sm_match = stores_df[stores_df["store_id"].str.upper() == resolved_sid.upper()]
        if not sm_match.empty:
            resolved_region = str(sm_match["region"].iloc[0])

    is_low_conf = bool(pred.get("is_low_confidence"))
    outcome_status = str(pred.get("outcome_status") or ("uncertain" if is_low_conf else "recognised"))
    outcome_message: Optional[str] = None
    if outcome_status == "irrelevant":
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
        "suggested_issue_name": str(tax_match["issue_type"]),
        "escalation_rule": esc_rule,
        "resolved_store_id": resolved_sid,
        "resolved_region": resolved_region,
        "submitter_role": validated_submitter_role,
        "source_type": source_type,
        "customer_safe": False,
        "savedToSupabase": False,
        "storageError": None,
        "supabaseIds": None,
        "emailNotification": None,
    }

    resolved_store_name: Optional[str] = None
    if resolved_sid:
        sm_name_match = stores_df[stores_df["store_id"].str.upper() == resolved_sid.upper()]
        if not sm_name_match.empty and "store_name" in sm_name_match.columns:
            val = str(sm_name_match["store_name"].iloc[0] or "").strip()
            if val:
                resolved_store_name = val

    if req.save_to_supabase and token and outcome_status != "irrelevant":
        try:
            user = auth_user or verify_user_jwt(token)
            upsert_profile(token, user)
            saved = save_feedback_prediction_and_action(
                access_token=token,
                user_id=user["id"],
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
                submitter_role=validated_submitter_role,
                source_type=source_type,
                rating=req.rating,
                priority=esc_rule,
                model_version="rt05-tfidf-v1",
                prediction_status="low_confidence" if is_low_conf else "success",
                feedback_status="Needs Review" if is_low_conf else ("Routed" if int(pred["actionable"]) == 1 else "Logged"),
            )
            response["savedToSupabase"] = True
            fb_id = saved["feedback_record"]["id"]
            response["supabaseIds"] = {
                "feedback_id": fb_id,
                "prediction_id": saved["ml_prediction"]["id"],
                "action_id": saved["action_item"]["id"] if saved.get("action_item") else None,
            }

            if should_trigger_high_severity_email(outcome_status, pred["severity"], ui_dept):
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
    try:
        return fetch_user_supabase_records(token, user["id"])
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.patch("/api/v1/supabase/actions/{action_id}")
def patch_supabase_action(
    action_id: str,
    req: ActionPatchRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict:
    token, user = _require_authenticated_user(authorization)
    try:
        updated = update_action_item_status(
            token,
            user_id=user["id"],
            action_id=action_id,
            status=req.status,
            assigned_department=req.assigned_department,
            assigned_to=req.assigned_to,
            resolution_notes=req.resolution_notes,
        )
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
    try:
        raw_records = fetch_user_supabase_records(token, user["id"])
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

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
    try:
        raw_records = fetch_user_supabase_records(token, user["id"])
    except SupabaseRLSBlockedError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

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
