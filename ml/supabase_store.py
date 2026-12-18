"""Supabase REST client helper for FastAPI backend.

Strictly respects Row Level Security (RLS) AND enforces server-side user_id
filtering from the verified Supabase JWT (`GET /auth/v1/user`). Never reads
or uses any service_role or secret keys, and never trusts client-supplied user IDs.
"""
from __future__ import annotations

import json
import os
import threading
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
_ENV_FILE_LOCK = threading.Lock()


def _format_env_value(value: str) -> str:
    escaped = str(value).replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def update_env_file_vars(updates: Dict[str, str], env_path: Optional[Path] = None) -> Path:
    """Safely update specified key=value entries in `.env` and sync `os.environ`.

    Preserves all existing comments, blank lines, and unrelated keys (such as API secrets).
    """
    target = env_path or (ROOT / ".env")
    clean_updates = {str(k).strip(): str(v).strip() for k, v in updates.items() if str(k).strip()}
    if not clean_updates:
        return target

    with _ENV_FILE_LOCK:
        existing_lines: List[str] = []
        if target.exists():
            existing_lines = target.read_text(encoding="utf-8-sig").splitlines()

        replaced = set()
        new_lines: List[str] = []
        for raw_line in existing_lines:
            stripped = raw_line.strip()
            if stripped and not stripped.startswith("#") and "=" in stripped:
                k_part = stripped.split("=", 1)[0].strip()
                if k_part.lower().startswith("export "):
                    k_part = k_part[7:].strip()
                if k_part in clean_updates:
                    new_lines.append(f"{k_part}={_format_env_value(clean_updates[k_part])}")
                    replaced.add(k_part)
                    continue
            new_lines.append(raw_line)

        missing_keys = [k for k in clean_updates if k not in replaced]
        if missing_keys:
            if new_lines and new_lines[-1].strip():
                new_lines.append("")
            for k in missing_keys:
                new_lines.append(f"{k}={_format_env_value(clean_updates[k])}")

        content = "\n".join(new_lines) + ("\n" if new_lines else "")
        target.write_text(content, encoding="utf-8")

        for k, v in clean_updates.items():
            if v:
                os.environ[k] = v
            else:
                os.environ.pop(k, None)

    return target


def _load_env_file() -> Dict[str, str]:
    """Read key=value pairs from project .env (and optional .env.local) without external dependencies."""
    values: Dict[str, str] = {}
    for env_path in (ROOT / ".env", ROOT / ".env.local"):
        if not env_path.exists():
            continue
        for raw_line in env_path.read_text(encoding="utf-8-sig").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            key = k.strip()
            if key.lower().startswith("export "):
                key = key[7:].strip()
            val = v.strip()
            if val and val[0] in ('"', "'"):
                quote_char = val[0]
                end_idx = val.find(quote_char, 1)
                val = val[1:end_idx] if end_idx != -1 else val.strip('"').strip("'")
            else:
                if " #" in val:
                    val = val.split(" #", 1)[0].strip()
                val = val.strip('"').strip("'")
            values[key] = val
    return values


def get_supabase_config() -> Tuple[str, str]:
    """Return (supabase_url, supabase_anon_key) from env or .env."""
    file_env = _load_env_file()
    url = (
        os.getenv("SUPABASE_URL")
        or os.getenv("VITE_SUPABASE_URL")
        or file_env.get("SUPABASE_URL")
        or file_env.get("VITE_SUPABASE_URL")
        or ""
    ).rstrip("/")
    if url.endswith("/rest/v1"):
        url = url[: -len("/rest/v1")]

    anon_key = (
        os.getenv("SUPABASE_ANON_KEY")
        or os.getenv("VITE_SUPABASE_ANON_KEY")
        or file_env.get("SUPABASE_ANON_KEY")
        or file_env.get("VITE_SUPABASE_ANON_KEY")
        or ""
    )
    return url, anon_key


class SupabaseRLSBlockedError(RuntimeError):
    """Raised when Supabase rejects a request due to auth, RLS, or schema rules."""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code


def _request_json(
    full_url: str,
    anon_key: str,
    access_token: Optional[str] = None,
    method: str = "GET",
    payload: Any = None,
    extra_headers: Optional[Dict[str, str]] = None,
) -> Any:
    headers = {
        "apikey": anon_key,
        "Content-Type": "application/json",
    }
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    if extra_headers:
        headers.update(extra_headers)

    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(full_url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            body = resp.read().decode("utf-8").strip()
            return json.loads(body) if body else None
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise SupabaseRLSBlockedError(exc.code, f"Supabase HTTP {exc.code}: {err_body}") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise SupabaseRLSBlockedError(503, f"Supabase network/TLS error: {exc}") from exc


def verify_user_jwt(access_token: str) -> Dict[str, Any]:
    """Verify the user's Supabase JWT via /auth/v1/user and return the user object."""
    url, anon_key = get_supabase_config()
    if not url or not anon_key:
        raise SupabaseRLSBlockedError(503, "Supabase URL or anon key is missing in .env.")
    user = _request_json(f"{url}/auth/v1/user", anon_key, access_token=access_token, method="GET")
    if not isinstance(user, dict) or not user.get("id"):
        raise SupabaseRLSBlockedError(401, "Invalid or expired Supabase user session.")
    return user


def fetch_user_profile(access_token: str, user_id: str) -> Optional[Dict[str, Any]]:
    """Fetch the authenticated user's profile row from `profiles`."""
    url, anon_key = get_supabase_config()
    uid_q = urllib.parse.quote(str(user_id), safe="")
    rows = _request_json(
        f"{url}/rest/v1/profiles?id=eq.{uid_q}&select=*&limit=1",
        anon_key,
        access_token=access_token,
        method="GET",
    )
    if isinstance(rows, list) and rows:
        return rows[0]
    return None


def upsert_profile(access_token: str, user: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Ensure a row exists in `profiles` (id, full_name, email, avatar_url) for verified user."""
    url, anon_key = get_supabase_config()
    meta = user.get("user_metadata") or {}
    email = user.get("email") or ""
    full_name = (meta.get("full_name") or meta.get("name") or email.split("@")[0] or "PULSEIQ User").strip()
    avatar_url = meta.get("avatar_url") or meta.get("picture") or None

    from datetime import datetime, timezone

    base_row = {
        "id": user["id"],
        "full_name": full_name,
        "email": email,
        "avatar_url": avatar_url,
    }
    ext_row = {
        **base_row,
        "last_login_at": datetime.now(timezone.utc).isoformat(),
        "account_status": "active",
    }
    try:
        res = _request_json(
            f"{url}/rest/v1/profiles?on_conflict=id",
            anon_key,
            access_token=access_token,
            method="POST",
            payload=ext_row,
            extra_headers={"Prefer": "resolution=merge-duplicates,return=representation"},
        )
    except SupabaseRLSBlockedError as exc:
        err_l = str(exc).lower()
        if exc.status_code == 400 and ("last_login_at" in err_l or "account_status" in err_l):
            res = _request_json(
                f"{url}/rest/v1/profiles?on_conflict=id",
                anon_key,
                access_token=access_token,
                method="POST",
                payload=base_row,
                extra_headers={"Prefer": "resolution=merge-duplicates,return=representation"},
            )
        else:
            raise
    return res[0] if isinstance(res, list) and res else res


def _insert_with_optional_user_id(
    url: str,
    anon_key: str,
    access_token: str,
    table: str,
    payload: Dict[str, Any],
    user_id: str,
) -> Any:
    """Insert a row including `user_id` for RLS, falling back if the table lacks `user_id`."""
    try:
        return _request_json(
            f"{url}/rest/v1/{table}",
            anon_key,
            access_token=access_token,
            method="POST",
            payload={**payload, "user_id": user_id},
            extra_headers={"Prefer": "return=representation"},
        )
    except SupabaseRLSBlockedError as exc:
        if exc.status_code == 400 and "user_id" in str(exc).lower():
            return _request_json(
                f"{url}/rest/v1/{table}",
                anon_key,
                access_token=access_token,
                method="POST",
                payload=payload,
                extra_headers={"Prefer": "return=representation"},
            )
        raise


def save_feedback_prediction_and_action(
    access_token: str,
    user_id: str,
    feedback_text: str,
    source: str,
    store_id: Optional[str],
    region: Optional[str],
    issue_type: str,
    severity: str,
    actionable: int,
    department: str,
    confidence: float,
    action_description: str,
    submitter_role: str = "customer",
    source_type: Optional[str] = None,
    rating: Optional[float] = None,
    priority: Optional[str] = None,
    model_version: str = "rt05-tfidf-v1",
    prediction_status: str = "success",
    feedback_status: str = "Received",
) -> Dict[str, Any]:
    """Save feedback_records -> ml_predictions -> action_items under verified user_id."""
    url, anon_key = get_supabase_config()

    fb_base_payload: Dict[str, Any] = {
        "user_id": user_id,
        "feedback_text": feedback_text,
        "source": source,
        "store_id": store_id,
        "region": region,
    }
    fb_extended_payload: Dict[str, Any] = {
        **fb_base_payload,
        "submitter_role": submitter_role,
        "source_type": source_type or source,
        "status": feedback_status,
    }
    if rating is not None:
        fb_extended_payload["rating"] = int(round(rating))
    try:
        fb_rows = _request_json(
            f"{url}/rest/v1/feedback_records",
            anon_key,
            access_token=access_token,
            method="POST",
            payload=fb_extended_payload,
            extra_headers={"Prefer": "return=representation"},
        )
    except SupabaseRLSBlockedError as exc:
        err_l = str(exc).lower()
        if exc.status_code == 400 and any(
            col in err_l for col in ("submitter_role", "source_type", "rating", "status")
        ):
            fb_rows = _request_json(
                f"{url}/rest/v1/feedback_records",
                anon_key,
                access_token=access_token,
                method="POST",
                payload=fb_base_payload,
                extra_headers={"Prefer": "return=representation"},
            )
        else:
            raise
    fb_row = fb_rows[0] if isinstance(fb_rows, list) and fb_rows else fb_rows
    feedback_id = fb_row["id"]

    pred_payload: Dict[str, Any] = {
        "feedback_id": feedback_id,
        "issue_type": issue_type,
        "severity": severity,
        "actionable": bool(actionable == 1),
        "department": department,
        "confidence": confidence,
    }
    try:
        pred_rows = _insert_with_optional_user_id(
            url, anon_key, access_token, "ml_predictions", pred_payload, user_id
        )
    except SupabaseRLSBlockedError as exc:
        if exc.status_code == 400 and "invalid input syntax for type integer" in str(exc).lower():
            pred_payload["actionable"] = int(actionable)
            pred_rows = _insert_with_optional_user_id(
                url, anon_key, access_token, "ml_predictions", pred_payload, user_id
            )
        else:
            raise

    pred_row = pred_rows[0] if isinstance(pred_rows, list) and pred_rows else pred_rows
    prediction_id = pred_row["id"]

    action_row = None
    if actionable == 1 or str(severity).lower() in {"high", "critical"}:
        # Prevent duplicate open action items for the same user, store, department, and feedback
        existing_records = fetch_user_supabase_records(access_token, user_id)
        fb_by_id = {str(r.get("id")): r for r in existing_records["feedback_records"]}
        pred_by_id = {str(p.get("id")): p for p in existing_records["ml_predictions"]}
        norm_text = " ".join(feedback_text.lower().split())
        norm_store = (store_id or "").strip().upper()

        for act in existing_records["action_items"]:
            if str(act.get("status") or "").lower() in {"resolved", "rejected"}:
                continue
            if str(act.get("assigned_department") or "") != department:
                continue
            prev_pred = pred_by_id.get(str(act.get("prediction_id"))) or {}
            prev_fb = fb_by_id.get(str(prev_pred.get("feedback_id"))) or {}
            prev_text = " ".join(str(prev_fb.get("feedback_text") or "").lower().split())
            prev_store = str(prev_fb.get("store_id") or "").strip().upper()
            if prev_text == norm_text and prev_store == norm_store:
                action_row = act
                break

        if action_row is None:
            is_valid_dept = department not in {"Needs Manual Review", "None (not actionable)", ""}
            default_owner = f"{department} Team" if is_valid_dept else None
            act_base = {
                "prediction_id": prediction_id,
                "action_description": action_description,
                "assigned_department": department,
                "status": "Pending",
            }
            act_ext = {
                **act_base,
                "priority": str(severity or "Medium").capitalize(),
                **({"assigned_to": default_owner} if default_owner else {}),
            }
            try:
                act_rows = _insert_with_optional_user_id(
                    url, anon_key, access_token, "action_items", act_ext, user_id
                )
            except SupabaseRLSBlockedError as exc:
                err_l = str(exc).lower()
                if exc.status_code == 400 and ("assigned_to" in err_l or "priority" in err_l):
                    act_rows = _insert_with_optional_user_id(
                        url, anon_key, access_token, "action_items", act_base, user_id
                    )
                else:
                    raise
            action_row = act_rows[0] if isinstance(act_rows, list) and act_rows else act_rows

    return {
        "feedback_record": fb_row,
        "ml_prediction": pred_row,
        "action_item": action_row,
    }


def _in_filter(ids: List[str]) -> str:
    quoted = ",".join(urllib.parse.quote(str(x), safe="") for x in ids)
    return f"in.({quoted})"


def fetch_user_supabase_records(access_token: str, user_id: str) -> Dict[str, List[Dict[str, Any]]]:
    """Fetch ONLY records belonging to verified `user_id` (enforces both RLS and user_id filter)."""
    url, anon_key = get_supabase_config()
    uid_q = urllib.parse.quote(str(user_id), safe="")

    fb_rows = _request_json(
        f"{url}/rest/v1/feedback_records?user_id=eq.{uid_q}&select=*&order=created_at.desc&limit=500",
        anon_key,
        access_token=access_token,
    ) or []

    if not fb_rows:
        return {"feedback_records": [], "ml_predictions": [], "action_items": [], "email_notifications": []}

    fb_ids = [str(r["id"]) for r in fb_rows if r.get("id") is not None]
    pred_rows = (
        _request_json(
            f"{url}/rest/v1/ml_predictions?feedback_id={_in_filter(fb_ids)}&select=*&order=created_at.desc&limit=500",
            anon_key,
            access_token=access_token,
        )
        or []
    )

    notif_rows: List[Dict[str, Any]] = []
    try:
        notif_rows = (
            _request_json(
                f"{url}/rest/v1/email_notifications?feedback_id={_in_filter(fb_ids)}&select=*&order=created_at.desc&limit=500",
                anon_key,
                access_token=access_token,
            )
            or []
        )
    except SupabaseRLSBlockedError:
        notif_rows = []

    if not pred_rows:
        return {
            "feedback_records": fb_rows,
            "ml_predictions": [],
            "action_items": [],
            "email_notifications": notif_rows,
        }

    pred_ids = [str(p["id"]) for p in pred_rows if p.get("id") is not None]
    act_rows = (
        _request_json(
            f"{url}/rest/v1/action_items?prediction_id={_in_filter(pred_ids)}&select=*&order=created_at.desc&limit=500",
            anon_key,
            access_token=access_token,
        )
        or []
    )

    return {
        "feedback_records": fb_rows,
        "ml_predictions": pred_rows,
        "action_items": act_rows,
        "email_notifications": notif_rows,
    }


def update_action_item_status(
    access_token: str,
    user_id: str,
    action_id: str,
    status: Optional[str] = None,
    assigned_department: Optional[str] = None,
    assigned_to: Optional[str] = None,
    resolution_notes: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Update status / assigned_department / assigned_to / resolution_notes on an `action_items` row."""
    url, anon_key = get_supabase_config()
    user_records = fetch_user_supabase_records(access_token, user_id)
    owned_map = {
        str(a["id"]): a for a in user_records["action_items"] if a.get("id") is not None
    }
    if str(action_id) not in owned_map:
        raise SupabaseRLSBlockedError(403, "Action item does not belong to the authenticated user.")

    patch: Dict[str, Any] = {}
    if status is not None:
        patch["status"] = status
    if assigned_department is not None:
        patch["assigned_department"] = assigned_department
    if assigned_to is not None or resolution_notes is not None:
        import re

        desc = str(owned_map[str(action_id)].get("action_description") or "")
        if assigned_to is not None:
            desc = re.sub(r"\s*\[Assigned:\s*[^\]]+\]\s*", " ", desc).strip()
            clean_owner = assigned_to.strip()
            if clean_owner and clean_owner.lower() != "unassigned":
                desc = f"{desc} [Assigned: {clean_owner}]".strip()
                patch["assigned_to"] = clean_owner
            else:
                patch["assigned_to"] = None
        if resolution_notes is not None:
            desc = re.sub(r"\s*\[Notes:\s*[^\]]+\]\s*", " ", desc).strip()
            clean_notes = resolution_notes.strip()
            if clean_notes:
                desc = f"{desc} [Notes: {clean_notes}]".strip()
                patch["resolution_notes"] = clean_notes
            else:
                patch["resolution_notes"] = None
        patch["action_description"] = desc
    if not patch:
        return None

    encoded_id = urllib.parse.quote(str(action_id), safe="")
    if status == "Resolved":
        from datetime import datetime, timezone

        patch["resolved_at"] = datetime.now(timezone.utc).isoformat()
    try:
        rows = _request_json(
            f"{url}/rest/v1/action_items?id=eq.{encoded_id}",
            anon_key,
            access_token=access_token,
            method="PATCH",
            payload=patch,
            extra_headers={"Prefer": "return=representation"},
        )
    except SupabaseRLSBlockedError as exc:
        err_l = str(exc).lower()
        missing_cols = [col for col in ("resolved_at", "assigned_to", "resolution_notes") if col in err_l]
        if exc.status_code == 400 and missing_cols:
            for col in missing_cols:
                patch.pop(col, None)
            if not patch:
                return owned_map[str(action_id)]
            rows = _request_json(
                f"{url}/rest/v1/action_items?id=eq.{encoded_id}",
                anon_key,
                access_token=access_token,
                method="PATCH",
                payload=patch,
                extra_headers={"Prefer": "return=representation"},
            )
        else:
            raise

    # Best-effort audit log into action_item_history when table is present
    try:
        _request_json(
            f"{url}/rest/v1/action_item_history",
            anon_key,
            access_token=access_token,
            method="POST",
            payload={
                "action_item_id": str(action_id),
                "user_id": user_id,
                "event_type": "status_update" if status else "task_update",
                "old_value": str(owned_map[str(action_id)].get("status") or ""),
                "new_value": str(status or assigned_department or assigned_to or "updated"),
                "note": resolution_notes or assigned_to or None,
            },
        )
    except SupabaseRLSBlockedError:
        pass

    return rows[0] if isinstance(rows, list) and rows else rows


def fetch_workspace_settings(access_token: str, user_id: str) -> Optional[Dict[str, Any]]:
    """Fetch user's persisted `workspace_settings` row if the table exists."""
    url, anon_key = get_supabase_config()
    uid_q = urllib.parse.quote(str(user_id), safe="")
    try:
        rows = _request_json(
            f"{url}/rest/v1/workspace_settings?user_id=eq.{uid_q}&select=*&limit=1",
            anon_key,
            access_token=access_token,
            method="GET",
        )
        return rows[0] if isinstance(rows, list) and rows else None
    except SupabaseRLSBlockedError:
        return None


def upsert_workspace_settings(access_token: str, user_id: str, settings: Dict[str, Any]) -> Dict[str, Any]:
    """Persist user's `workspace_settings` row in Supabase."""
    url, anon_key = get_supabase_config()
    payload = {**settings, "user_id": user_id}
    res = _request_json(
        f"{url}/rest/v1/workspace_settings?on_conflict=user_id",
        anon_key,
        access_token=access_token,
        method="POST",
        payload=payload,
        extra_headers={"Prefer": "resolution=merge-duplicates,return=representation"},
    )
    return res[0] if isinstance(res, list) and res else res


def fetch_email_notification_by_feedback_id(
    access_token: str,
    user_id: str,
    feedback_id: str,
) -> Optional[Dict[str, Any]]:
    """Fetch existing email notification tracking row for `feedback_id` owned by `user_id`."""
    url, anon_key = get_supabase_config()
    fid_q = urllib.parse.quote(str(feedback_id), safe="")
    uid_q = urllib.parse.quote(str(user_id), safe="")
    try:
        rows = _request_json(
            f"{url}/rest/v1/email_notifications?feedback_id=eq.{fid_q}&user_id=eq.{uid_q}&select=*&limit=1",
            anon_key,
            access_token=access_token,
            method="GET",
        )
        return rows[0] if isinstance(rows, list) and rows else None
    except SupabaseRLSBlockedError:
        return None


def upsert_email_notification(
    access_token: str,
    user_id: str,
    feedback_id: str,
    assigned_department: str,
    recipient_email: Optional[str],
    status: str,
    subject: Optional[str] = None,
    provider: Optional[str] = None,
    provider_message_id: Optional[str] = None,
    error_message: Optional[str] = None,
    attempts: int = 0,
    sent_at: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Insert or update an `email_notifications` row keyed by `feedback_id`."""
    from datetime import datetime, timezone

    url, anon_key = get_supabase_config()
    payload: Dict[str, Any] = {
        "user_id": user_id,
        "feedback_id": str(feedback_id),
        "assigned_department": assigned_department,
        "recipient_email": recipient_email,
        "status": status,
        "subject": subject,
        "provider": provider,
        "provider_message_id": provider_message_id,
        "error_message": error_message,
        "attempts": attempts,
        "sent_at": sent_at,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        res = _request_json(
            f"{url}/rest/v1/email_notifications?on_conflict=feedback_id",
            anon_key,
            access_token=access_token,
            method="POST",
            payload=payload,
            extra_headers={"Prefer": "resolution=merge-duplicates,return=representation"},
        )
        return res[0] if isinstance(res, list) and res else res
    except SupabaseRLSBlockedError:
        return None


def fetch_department_email_settings_from_supabase(
    access_token: str,
    user_id: str,
) -> Optional[Dict[str, str]]:
    """Best-effort fetch of non-secret department recipient emails from `department_email_settings`."""
    url, anon_key = get_supabase_config()
    if not url or not anon_key or not access_token:
        return None
    uid_q = urllib.parse.quote(str(user_id), safe="")
    try:
        rows = _request_json(
            f"{url}/rest/v1/department_email_settings?user_id=eq.{uid_q}&select=department,recipient_email",
            anon_key,
            access_token=access_token,
            method="GET",
        )
        if isinstance(rows, list):
            return {
                str(r["department"]): str(r.get("recipient_email") or "").strip()
                for r in rows
                if r.get("department")
            }
        return {}
    except SupabaseRLSBlockedError:
        return None


def upsert_department_email_settings_in_supabase(
    access_token: str,
    user_id: str,
    dept_emails: Dict[str, str],
) -> bool:
    """Best-effort sync of non-secret department emails into `department_email_settings`."""
    from datetime import datetime, timezone

    url, anon_key = get_supabase_config()
    if not url or not anon_key or not access_token or not dept_emails:
        return False
    now_iso = datetime.now(timezone.utc).isoformat()
    payload = [
        {
            "user_id": user_id,
            "department": dept,
            "recipient_email": email or None,
            "updated_at": now_iso,
        }
        for dept, email in dept_emails.items()
    ]
    try:
        _request_json(
            f"{url}/rest/v1/department_email_settings?on_conflict=user_id,department",
            anon_key,
            access_token=access_token,
            method="POST",
            payload=payload,
            extra_headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )
        return True
    except SupabaseRLSBlockedError:
        return False
