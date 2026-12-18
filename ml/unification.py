"""Unified store-level feedback grouping and combined priority analysis for RT-05.

Integrates customer feedback (online reviews, in-app ratings, call-centre transcripts,
imported external feedback) and employee feedback (staff shift notes, operational
issues) by actual `store_id` without ever guessing missing stores or mixing stores.
"""
from __future__ import annotations

import math
import re
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd

from ml.insights import CHANNEL_TO_UI, DEPT_TO_UI, POLICY_FLAG_MAP

VALID_DEPARTMENTS = {"Store Operations", "Supply Chain", "Merchandising", "Digital", "HR"}
VALID_REGIONS = {"south", "west", "north", "east", "central"}
SEVERITY_ORDER = {"low": 0, "medium": 1, "high": 2, "critical": 3}

PLACEHOLDER_STORE_IDS = {"", "UNASSIGNED", "STORE", "NONE", "NULL", "N/A", "UNKNOWN", "AUTO"}

# Unambiguous city/hub store prefixes when store_master.csv does not contain a custom store ID (e.g. HYD-024)
STORE_PREFIX_REGION_MAP: Dict[str, str] = {
    "HYD": "south",
    "BLR": "south",
    "CHN": "south",
    "KOC": "south",
    "MAD": "south",
    "COI": "south",
    "MUM": "west",
    "PUN": "west",
    "AHM": "west",
    "SUR": "west",
    "NAG": "west",
    "NAS": "west",
    "DEL": "north",
    "GGN": "north",
    "NOI": "north",
    "JAI": "north",
    "LKO": "north",
    "CHD": "north",
    "DEH": "north",
    "KOL": "east",
    "PAT": "east",
    "RAN": "east",
    "BHU": "east",
    "GUW": "east",
    "IND": "central",
    "BHO": "central",
    "RAI": "central",
    "JBP": "central",
    "GWL": "central",
}

COLD_CHAIN_RE = re.compile(
    r"\b(freezer|chiller|refrigerat\w*|frozen|ice\s*cream|deep\s*freeze\w*|cold\s*chain|cold\s*room|melting|thawed)\b",
    re.IGNORECASE,
)
NON_COLD_EQUIPMENT_RE = re.compile(
    r"\b(ac|air\s*condition\w*|lift|elevator|lights?|lighting|weighing\s*scale|pos|card\s*machine|billing\s*machine|printer)\b",
    re.IGNORECASE,
)

# Issues directly impacting customer experience vs store operations (for dual-impact scoring)
CUSTOMER_EXPERIENCE_ISSUES = {
    "IT01", "IT03", "IT04", "IT06", "IT07", "IT08", "IT10", "IT12", "IT13",
    "IT14", "IT15", "IT16", "IT17", "IT18", "IT19", "IT20", "IT21", "IT22",
    "IT23", "IT24", "IT25", "IT26", "IT27", "IT28", "IT29", "IT30",
}
STORE_OPERATIONS_ISSUES = {
    "IT01", "IT02", "IT03", "IT04", "IT05", "IT06", "IT07", "IT08", "IT09",
    "IT10", "IT11", "IT14", "IT15", "IT16", "IT19", "IT23", "IT24", "IT25", "IT30",
}


def normalize_store_id(raw: Any) -> str:
    """Normalize a store_id without inventing or guessing missing stores."""
    val = str(raw or "").strip()
    if not val:
        return ""
    up = val.upper()
    if up in PLACEHOLDER_STORE_IDS:
        return ""
    if up.startswith("STORE "):
        candidate = up[6:].strip()
        if candidate and candidate not in PLACEHOLDER_STORE_IDS:
            up = candidate
    # Canonicalize spaced/underscored store codes like "HYD 024" -> "HYD-024" or "ST BLR 01" -> "ST-BLR-01"
    m_city = re.fullmatch(r"([A-Z]{3})[\s_]+(\d{2,4})", up)
    if m_city:
        return f"{m_city.group(1)}-{m_city.group(2)}"
    m_st = re.fullmatch(r"ST[\s_]+([A-Z]{3})[\s_]+(\d{2,4})", up)
    if m_st:
        return f"ST-{m_st.group(1)}-{m_st.group(2)}"
    return up


def infer_region_from_store_id(
    store_id: str,
    store_master: Optional[pd.DataFrame] = None,
) -> Optional[str]:
    """Resolve region from store_master.csv or an unambiguous city prefix; never guess."""
    sid = normalize_store_id(store_id)
    if not sid:
        return None
    if store_master is not None and not store_master.empty and "store_id" in store_master.columns:
        match = store_master[store_master["store_id"].astype(str).str.upper() == sid]
        if not match.empty and "region" in match.columns:
            reg = str(match["region"].iloc[0] or "").strip().lower()
            if reg in VALID_REGIONS:
                return reg

    # Check prefixes such as HYD-024 or ST-HYD-01
    parts = [p for p in sid.split("-") if p and p != "ST"]
    if parts:
        prefix = parts[0]
        if prefix in STORE_PREFIX_REGION_MAP:
            return STORE_PREFIX_REGION_MAP[prefix]
    return None


def resolve_store_name(
    store_id: str,
    store_master: Optional[pd.DataFrame] = None,
) -> str:
    """Return store name from store_master.csv or truthful label; keep 'Store Unspecified' when missing."""
    sid = normalize_store_id(store_id)
    if not sid:
        return "Store Unspecified"
    if store_master is not None and not store_master.empty and "store_id" in store_master.columns:
        match = store_master[store_master["store_id"].astype(str).str.upper() == sid]
        if not match.empty and "store_name" in match.columns:
            name = str(match["store_name"].iloc[0] or "").strip()
            if name:
                return name
    return f"Store {sid}"


def normalize_region(
    raw: Any,
    store_id: str = "",
    store_master: Optional[pd.DataFrame] = None,
) -> str:
    """Normalize region while avoiding false attribution for unassigned/storeless records."""
    val = str(raw or "").strip().lower()
    if val in VALID_REGIONS:
        return val
    inferred = infer_region_from_store_id(store_id, store_master)
    if inferred:
        return inferred
    return "unassigned"


def classify_feedback_source(
    submitter_role: Any,
    source: Any,
    source_type: Any = None,
) -> Dict[str, str]:
    """Classify feedback cleanly into Customer vs Employee while preserving channel metadata."""
    role = str(submitter_role or "").strip().lower()
    src = str(source_type or source or "online_review").strip().lower()

    if role == "employee" or (role not in {"customer", "imported"} and src in {"staff_shift_note", "staff_note", "shift_note"}):
        source_group = "employee"
        source_badge = "Employee"
    else:
        source_group = "customer"
        source_badge = "Customer"

    detail_map = {
        "online_review": "Online Review",
        "in_app": "App Rating",
        "staff_shift_note": "Staff Shift Note",
        "call_centre": "Call Centre",
        "call_centre_ticket": "Call Centre",
        "manual_manager_task": "Manual Store Task",
    }
    source_detail = detail_map.get(src, CHANNEL_TO_UI.get(src, "Customer Feedback"))
    if role == "imported" and source_group == "customer":
        source_detail = f"Imported · {source_detail}"

    return {
        "sourceGroup": source_group,  # "customer" | "employee"
        "sourceBadge": source_badge,  # "Customer" | "Employee"
        "sourceDetail": source_detail,
    }


def extract_issue_code(issue_label: Any) -> str:
    raw = str(issue_label or "").strip()
    if ":" in raw:
        return raw.split(":", 1)[0].strip().upper()
    return raw.upper()


def is_non_issue_code(issue_code: str) -> bool:
    up = issue_code.upper()
    return up.startswith("NI01") or up.startswith("NI02") or up.startswith("NI03")


def is_cold_chain_equipment_text(text: str) -> bool:
    """Return True when text specifically describes freezer/chiller cold-chain problems."""
    txt = str(text or "")
    return bool(COLD_CHAIN_RE.search(txt)) and not bool(NON_COLD_EQUIPMENT_RE.search(txt))


def canonicalize_issue(
    issue_label: str,
    feedback_text: str,
    department: str,
    taxonomy_lookup: Optional[Dict[str, Dict[str, str]]] = None,
) -> Tuple[str, str, str, bool]:
    """Return (canonical_code, canonical_label, canonical_department, is_groupable).

    Ensures semantically identical store problems (such as a customer reporting
    melting freezer ice cream [IT10] and an employee reporting a stopped freezer [IT11])
    group together under the right store-level issue while keeping each original record intact.
    """
    code = extract_issue_code(issue_label)
    if (
        not code
        or is_non_issue_code(code)
        or code.startswith("UNCERTAIN")
        or code.startswith("MANUAL")
        or code == "UNCLASSIFIED"
    ):
        return code or "UNCLASSIFIED", str(issue_label or "Unclassified"), department, False

    if code == "IT11" and is_cold_chain_equipment_text(feedback_text):
        code = "IT10"

    if taxonomy_lookup and code in taxonomy_lookup:
        tx = taxonomy_lookup[code]
        canon_label = f"{code}: {tx['name']}"
        canon_dept = tx.get("owner") or department
        return code, canon_label, canon_dept, True

    return code, str(issue_label), department, True


def build_store_group_key(
    store_id: str,
    canonical_code: str,
    is_groupable: bool,
) -> Optional[str]:
    """Build strict per-store group key; returns None if store_id is missing (never mix stores)."""
    sid = normalize_store_id(store_id)
    if not sid or not is_groupable:
        return None
    return f"{sid}::{canonical_code}"


def _parse_dt_utc(val: Any) -> datetime:
    if isinstance(val, datetime):
        return val if val.tzinfo else val.replace(tzinfo=timezone.utc)
    raw = str(val or "").strip()
    if not raw:
        return datetime.now(timezone.utc)
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return datetime.now(timezone.utc)


def compute_combined_priority(
    rows: List[Dict[str, Any]],
    *,
    canonical_code: str,
    taxonomy_lookup: Optional[Dict[str, Dict[str, str]]] = None,
    now_dt: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Compute unified store-level priority from customer + employee evidence.

    Guarantees:
    - Corroborated customer + employee reports elevate priority within their severity tier.
    - Safety / policy floor issues always retain minimum High/Critical severity & priority.
    - High volumes of Low-severity complaints are strictly bounded (<= 56) so they can
      never outrank High (>= 68) or Critical (>= 85) safety issues.
    """
    now = now_dt or datetime.now(timezone.utc)
    tax = (taxonomy_lookup or {}).get(canonical_code.upper(), {})
    policy_floor = str(tax.get("floor") or "low").lower()
    policy_flag = POLICY_FLAG_MAP.get(canonical_code.upper())

    customer_count = 0
    employee_count = 0
    max_sev_rank = SEVERITY_ORDER.get(policy_floor, 0)
    latest_dt: Optional[datetime] = None

    for r in rows:
        fb = r.get("fb") or {}
        src_info = classify_feedback_source(
            fb.get("submitter_role") or r.get("submitterRole"),
            fb.get("source") or r.get("source"),
            fb.get("source_type") or r.get("sourceType"),
        )
        if src_info["sourceGroup"] == "employee":
            employee_count += 1
        else:
            customer_count += 1

        sev_rank = SEVERITY_ORDER.get(str(r.get("severity") or "low").lower(), 0)
        if sev_rank > max_sev_rank:
            max_sev_rank = sev_rank

        dt = r.get("dt") or _parse_dt_utc(fb.get("created_at"))
        if latest_dt is None or dt > latest_dt:
            latest_dt = dt

    total_count = len(rows)
    sev_by_rank = {0: "Low", 1: "Medium", 2: "High", 3: "Critical"}
    effective_severity = sev_by_rank.get(max_sev_rank, "Low")

    hours_ago = max(0.0, (now - (latest_dt or now)).total_seconds() / 3600.0)
    if hours_ago <= 24.0:
        recency_bonus = 3.0
        recency_label = "Last 24h"
    elif hours_ago <= 72.0:
        recency_bonus = 2.0
        recency_label = "Last 3 days"
    elif hours_ago <= 168.0:
        recency_bonus = 1.0
        recency_label = "Last 7 days"
    else:
        recency_bonus = 0.0
        recency_label = "Older"

    affects_customer = customer_count > 0 or canonical_code.upper() in CUSTOMER_EXPERIENCE_ISSUES
    affects_ops = employee_count > 0 or canonical_code.upper() in STORE_OPERATIONS_ISSUES
    if affects_customer and affects_ops:
        impact_scope = "Customer Experience & Store Operations"
        impact_bonus = 2.0
    elif affects_customer:
        impact_scope = "Customer Experience"
        impact_bonus = 1.0
    else:
        impact_scope = "Store Operations"
        impact_bonus = 1.0

    # Logarithmic/capped volume weights prevent low-severity floods from dominating
    cust_bonus = min(6.0, 2.6 * math.log1p(customer_count)) if customer_count > 0 else 0.0
    emp_bonus = min(6.0, 3.0 * math.log1p(employee_count)) if employee_count > 0 else 0.0
    corroborated = customer_count >= 1 and employee_count >= 1
    corroboration_bonus = 6.0 if corroborated else 0.0
    repeat_bonus = 4.0 if total_count >= 3 else (2.0 if total_count == 2 else 0.0)
    evidence_bonus = cust_bonus + emp_bonus + corroboration_bonus + repeat_bonus + recency_bonus + impact_bonus

    is_safety_policy = policy_floor == "high" or bool(policy_flag)
    if effective_severity == "Critical":
        base = 88.0 if is_safety_policy else 85.0
        score = min(100.0, round(base + evidence_bonus * 0.40, 1))
        priority_tier = "Critical"
    elif effective_severity == "High":
        base = 72.0 if is_safety_policy else 68.0
        score = min(84.0, round(base + evidence_bonus * 0.42, 1))
        priority_tier = "High"
    elif effective_severity == "Medium":
        score = min(64.0, round(40.0 + evidence_bonus * 0.85, 1))
        priority_tier = "Medium"
    else:
        raw_low = 14.0 + evidence_bonus * 1.1
        if corroborated or total_count >= 3:
            score = min(56.0, round(max(38.0, raw_low), 1))
            priority_tier = "Medium"
        else:
            score = min(36.0, round(raw_low, 1))
            priority_tier = "Low"

    reasons = [f"{effective_severity} severity"]
    if is_safety_policy:
        reasons.append("Safety/policy floor active")
    if corroborated:
        reasons.append(f"Corroborated ({customer_count} customer + {employee_count} employee)")
    elif total_count > 1:
        reasons.append(f"Repeated ({total_count} reports)")
    else:
        reasons.append("1 customer report" if customer_count else "1 employee report")
    reasons.append(recency_label)
    reasons.append(impact_scope)

    return {
        "combinedPriority": priority_tier,
        "combinedPriorityScore": score,
        "effectiveSeverity": effective_severity,
        "customerReportCount": customer_count,
        "employeeReportCount": employee_count,
        "totalReportCount": total_count,
        "isCrossSourceCorroborated": corroborated,
        "impactScope": impact_scope,
        "policyFlag": policy_flag,
        "isSafetyPolicy": is_safety_policy,
        "latestReportedAt": (latest_dt or now).isoformat(),
        "priorityRationale": " · ".join(reasons),
    }


def strip_customer_pii_metadata(metadata: Any) -> Dict[str, Any]:
    """Ensure customer personal contact fields are never exposed to employees."""
    if not isinstance(metadata, dict):
        return {}
    blocked = {
        "email", "customer_email", "user_email", "phone", "mobile",
        "customer_phone", "customer_name", "address", "ip_address",
    }
    return {k: v for k, v in metadata.items() if str(k).lower() not in blocked}
