"""Server-side department email configuration and notification delivery for RT-05.

Supports Resend (HTTP API) and SMTP via backend environment variables or `.env`.
Never exposes credentials to the frontend and never fabricates delivery success.
"""
from __future__ import annotations

import html
import json
import os
import re
import smtplib
import ssl
import threading
import urllib.error
import urllib.request
from dataclasses import dataclass
from email.message import EmailMessage
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

from ml.supabase_store import (
    ROOT,
    _load_env_file,
    resolve_writable_runtime_path,
    update_env_file_vars,
)

_LOCAL_EMAIL_CONFIG_PATH = resolve_writable_runtime_path(
    ROOT / "ml" / ".department_emails.local.json"
)
_LOCAL_CONFIG_LOCK = threading.Lock()


def _load_local_email_config() -> Dict[str, str]:
    """Read UI-saved department email settings without modifying `.env`."""
    with _LOCAL_CONFIG_LOCK:
        if not _LOCAL_EMAIL_CONFIG_PATH.exists():
            return {}
        try:
            data = json.loads(_LOCAL_EMAIL_CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return {str(k): str(v).strip() for k, v in data.items() if k}
        except (OSError, json.JSONDecodeError):
            pass
    return {}


def _write_local_email_config(updates: Dict[str, str]) -> Path:
    """Atomically persist Settings-managed email values to `ml/.department_emails.local.json` and `os.environ`."""
    with _LOCAL_CONFIG_LOCK:
        current: Dict[str, str] = {}
        if _LOCAL_EMAIL_CONFIG_PATH.exists():
            try:
                loaded = json.loads(_LOCAL_EMAIL_CONFIG_PATH.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    current = {str(k): str(v).strip() for k, v in loaded.items() if k}
            except (OSError, json.JSONDecodeError):
                current = {}
        for k, v in updates.items():
            clean_v = str(v).strip()
            current[str(k)] = clean_v
            if clean_v:
                os.environ[str(k)] = clean_v
            else:
                os.environ.pop(str(k), None)
        _LOCAL_EMAIL_CONFIG_PATH.write_text(json.dumps(current, indent=2) + "\n", encoding="utf-8")
    return _LOCAL_EMAIL_CONFIG_PATH

CANONICAL_DEPARTMENTS = (
    "Store Operations",
    "Supply Chain",
    "Merchandising",
    "Digital",
    "HR",
)

DEPARTMENT_ALIASES: Dict[str, str] = {
    "store ops": "Store Operations",
    "store operations": "Store Operations",
    "supply chain": "Supply Chain",
    "merchandising": "Merchandising",
    "digital": "Digital",
    "hr": "HR",
}

DEPARTMENT_ENV_VARS: Dict[str, str] = {
    "Store Operations": "DEPT_EMAIL_STORE_OPS",
    "Supply Chain": "DEPT_EMAIL_SUPPLY_CHAIN",
    "Merchandising": "DEPT_EMAIL_MERCHANDISING",
    "Digital": "DEPT_EMAIL_DIGITAL",
    "HR": "DEPT_EMAIL_HR",
}

ENV_VAR_TO_DEPARTMENT: Dict[str, str] = {v: k for k, v in DEPARTMENT_ENV_VARS.items()}


@dataclass(frozen=True)
class EmailSendResult:
    """Structured outcome from an email provider send attempt."""

    success: bool
    provider: str
    message_id: Optional[str] = None
    error: Optional[str] = None


def _get_config_value(key: str, default: str = "") -> str:
    """Read config value: Settings local store (if present), process env, then `.env`."""
    local_cfg = _load_local_email_config()
    if key in local_cfg:
        return local_cfg[key] or default
    env_val = os.getenv(key)
    if env_val is not None and env_val.strip():
        return env_val.strip()
    file_env = _load_env_file()
    file_val = file_env.get(key, "")
    return file_val.strip() if file_val else default


def normalize_department(department: Optional[str]) -> Optional[str]:
    """Normalize department name (e.g. 'Store Ops' -> 'Store Operations') if valid."""
    if not department:
        return None
    return DEPARTMENT_ALIASES.get(str(department).strip().lower())


def _is_test_mode_enabled() -> bool:
    """Return True only when explicit test-recipient override is enabled."""
    return _get_config_value("EMAIL_TEST_MODE", "false").lower() in {"true", "1", "yes"}


def get_department_email_map() -> Dict[str, Optional[str]]:
    """Return the effective recipient email for each of the 5 departments."""
    test_override = (_get_config_value("ALERT_TEST_EMAIL") or None) if _is_test_mode_enabled() else None
    mapping: Dict[str, Optional[str]] = {}
    for dept in CANONICAL_DEPARTMENTS:
        env_var = DEPARTMENT_ENV_VARS[dept]
        configured = test_override if test_override else (_get_config_value(env_var) or None)
        mapping[dept] = configured
    return mapping


def get_email_config_status(include_recipients: bool = False) -> Dict[str, object]:
    """Return non-sensitive backend email configuration status for diagnostics.

    Never returns API keys, SMTP passwords, or credentials.
    Only includes configured department email addresses when `include_recipients=True`
    (verified manager Settings view).
    """
    provider = _get_config_value("EMAIL_PROVIDER", "auto").lower()
    from_email = _get_config_value("EMAIL_FROM") or _get_config_value("RESEND_FROM_EMAIL")
    resend_key = _get_config_value("RESEND_API_KEY")
    smtp_host = _get_config_value("SMTP_HOST")
    test_mode = _is_test_mode_enabled()
    test_email = _get_config_value("ALERT_TEST_EMAIL")
    dept_map = get_department_email_map()
    sender_valid = bool(from_email and _is_valid_email(from_email, allow_display_name=True))
    using_onboarding = from_email.strip().lower().endswith("onboarding@resend.dev") or (
        "onboarding@resend.dev" in from_email.strip().lower()
    )

    departments = []
    for dept in CANONICAL_DEPARTMENTS:
        env_var = DEPARTMENT_ENV_VARS[dept]
        direct_val = _get_config_value(env_var)
        effective_val = dept_map.get(dept)
        entry: Dict[str, Any] = {
            "department": dept,
            "envVar": env_var,
            "directConfigured": bool(direct_val and _is_valid_email(direct_val)),
            "configured": bool(effective_val and _is_valid_email(effective_val)),
        }
        if include_recipients:
            entry["email"] = direct_val
        departments.append(entry)

    payload: Dict[str, object] = {
        "provider": provider,
        "senderConfigured": sender_valid,
        "usingResendOnboardingSender": using_onboarding,
        "apiKeyConfigured": bool(resend_key),
        "smtpConfigured": bool(smtp_host),
        "testMode": test_mode,
        "testRecipientConfigured": bool(test_email and _is_valid_email(test_email)),
        "departments": departments,
    }
    if include_recipients:
        payload["fromEmail"] = from_email
        payload["testEmail"] = test_email
    return payload


def validate_email_address(value: Optional[str], allow_display_name: bool = False) -> bool:
    """Validate email syntax."""
    return _is_valid_email(value, allow_display_name=allow_display_name)


def validate_department_email_updates(
    raw_updates: Dict[str, Any],
) -> Tuple[Dict[str, str], Optional[str]]:
    """Normalize and validate department recipient email updates.

    Accepts canonical department names ('Store Operations'), 'Store Ops', or env var
    names ('DEPT_EMAIL_STORE_OPS'). Empty strings clear the recipient.
    """
    normalized: Dict[str, str] = {}
    for raw_key, raw_val in raw_updates.items():
        key_clean = str(raw_key or "").strip()
        canon = ENV_VAR_TO_DEPARTMENT.get(key_clean.upper()) or normalize_department(key_clean)
        if not canon:
            return {}, f"Unknown department key: '{raw_key}'."
        email_val = str(raw_val or "").strip()
        if email_val and not _is_valid_email(email_val):
            return {}, f"Invalid email address for {canon}: '{email_val}'."
        normalized[canon] = email_val
    return normalized, None


def save_department_email_config(
    raw_updates: Dict[str, Any],
    *,
    email_test_mode: Optional[bool] = None,
    alert_test_email: Optional[str] = None,
    env_path: Optional[Path] = None,
) -> Tuple[Dict[str, str], Dict[str, object]]:
    """Validate and persist department recipient emails to backend `.env` and `os.environ`."""
    normalized, err = validate_department_email_updates(raw_updates)
    if err:
        raise ValueError(err)

    env_updates = {
        DEPARTMENT_ENV_VARS[dept]: email for dept, email in normalized.items()
    }
    if alert_test_email is not None:
        clean_test_email = str(alert_test_email).strip()
        if clean_test_email and not _is_valid_email(clean_test_email):
            raise ValueError(f"Invalid test recipient email address: '{clean_test_email}'.")
        env_updates["ALERT_TEST_EMAIL"] = clean_test_email
    if email_test_mode is not None:
        env_updates["EMAIL_TEST_MODE"] = "true" if email_test_mode else "false"
        if email_test_mode:
            effective_test = env_updates.get("ALERT_TEST_EMAIL", _get_config_value("ALERT_TEST_EMAIL"))
            if not effective_test or not _is_valid_email(effective_test):
                raise ValueError("Enter a valid Test Recipient Email before enabling Prototype Test Mode.")

    if env_path is not None:
        update_env_file_vars(env_updates, env_path=env_path)
    else:
        _write_local_email_config(env_updates)
    return normalized, get_email_config_status(include_recipients=True)


def get_provider_readiness_error() -> Optional[str]:
    """Return a clear configuration error if the backend email provider cannot send."""
    provider_pref = _get_config_value("EMAIL_PROVIDER", "auto").lower()
    resend_key = _get_config_value("RESEND_API_KEY")
    smtp_host = _get_config_value("SMTP_HOST")
    smtp_user = _get_config_value("SMTP_USER")
    from_email = _get_config_value("EMAIL_FROM") or _get_config_value("RESEND_FROM_EMAIL") or smtp_user

    use_resend = provider_pref == "resend" or (provider_pref == "auto" and bool(resend_key))
    use_smtp = provider_pref == "smtp" or (provider_pref == "auto" and not use_resend and bool(smtp_host))

    if not use_resend and not use_smtp:
        return "Email provider is not configured. Set RESEND_API_KEY or SMTP settings in backend .env."
    if use_resend and not resend_key:
        return "EMAIL_PROVIDER is set to resend, but RESEND_API_KEY is missing in backend .env."
    if use_smtp and not smtp_host:
        return "EMAIL_PROVIDER is set to smtp, but SMTP_HOST is missing in backend .env."
    if not from_email:
        return "Missing EMAIL_FROM sender address in backend .env."
    if not _is_valid_email(from_email, allow_display_name=True):
        return f"Invalid EMAIL_FROM sender address: '{from_email}'."
    return None


_EMAIL_RE = re.compile(r"^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$")
_DISPLAY_EMAIL_RE = re.compile(r"^.+<\s*([^@\s<>]+@[^@\s<>]+\.[^@\s<>]+)\s*>$")


def _is_valid_email(value: Optional[str], allow_display_name: bool = False) -> bool:
    """Validate basic email syntax (optionally allowing 'Name <addr@domain>')."""
    if not value:
        return False
    cleaned = str(value).strip()
    if _EMAIL_RE.match(cleaned):
        return True
    if allow_display_name and _DISPLAY_EMAIL_RE.match(cleaned):
        return True
    return False


def resolve_department_recipient(department: Optional[str]) -> Tuple[Optional[str], Optional[str], Optional[str]]:
    """Resolve (canonical_department, recipient_email, config_error)."""
    canonical = normalize_department(department)
    if not canonical:
        return None, None, f"Department '{department}' is not configured for urgent email routing."

    env_var = DEPARTMENT_ENV_VARS[canonical]
    if _is_test_mode_enabled():
        test_recipient = _get_config_value("ALERT_TEST_EMAIL")
        if test_recipient:
            if not _is_valid_email(test_recipient):
                return (
                    canonical,
                    None,
                    f"Invalid test recipient email address configured (ALERT_TEST_EMAIL): '{test_recipient}'.",
                )
            return canonical, test_recipient, None

    recipient = _get_config_value(env_var)
    if not recipient:
        return (
            canonical,
            None,
            f"Missing recipient email configuration for {canonical} (set {env_var}).",
        )
    if not _is_valid_email(recipient):
        return (
            canonical,
            None,
            f"Invalid recipient email address configured for {canonical}: '{recipient}'.",
        )
    return canonical, recipient, None


def should_trigger_high_severity_email(
    outcome_status: Optional[str],
    severity: Optional[str],
    department: Optional[str],
) -> bool:
    """Trigger only for recognised high/critical severity retail issues routed to a valid department."""
    if str(outcome_status or "").strip().lower() != "recognised":
        return False
    if str(severity or "").strip().lower() not in {"high", "critical"}:
        return False
    return normalize_department(department) is not None


def _format_source_label(submitter_role: Optional[str], source_type: Optional[str]) -> str:
    role_raw = str(submitter_role or "").strip().lower()
    role_label = {
        "customer": "Customer",
        "employee": "Employee",
        "imported": "Imported External Source",
    }.get(role_raw, "Feedback Submitter")
    src = str(source_type or "").strip()
    if src:
        return f"{role_label} ({src})"
    return role_label


def build_high_severity_email(
    *,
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
) -> Tuple[str, str, str]:
    """Build (subject, text_body, html_body) using only available fields."""
    clean_store_id = str(store_id).strip() if store_id else ""
    clean_store_name = str(store_name).strip() if store_name else ""
    if clean_store_name and clean_store_id and clean_store_id not in clean_store_name:
        store_display = f"{clean_store_name} ({clean_store_id})"
    elif clean_store_name:
        store_display = clean_store_name
    elif clean_store_id:
        store_display = clean_store_id
    else:
        store_display = "Unassigned Store"

    subject = f"[HIGH SEVERITY ALERT] - {issue_category} - {store_display}"

    source_display = _format_source_label(submitter_role, source_type)
    actionability_display = "Actionable" if actionable else "Not Actionable"
    severity_display = str(severity).strip().upper()
    clean_region = str(region).strip() if region else ""

    lines = [
        "URGENT REVIEW REQUIRED",
        "",
        "A high-severity retail feedback item was classified by the Voice-of-Store ML system "
        f"and routed to {department} for urgent review.",
        "",
        f"Feedback ID: {feedback_id}",
        f"Assigned Department: {department}",
        f"Issue Category: {issue_category}",
        f"Severity: {severity_display}",
        f"Actionability: {actionability_display}",
        f"Feedback Source: {source_display}",
    ]
    if clean_store_id or clean_store_name:
        lines.append(f"Store: {store_display}")
    if clean_region:
        lines.append(f"Region: {clean_region}")
    lines.extend(
        [
            f"Submitted At: {submitted_at}",
            "",
            "Original Feedback Message:",
            feedback_text.strip(),
        ]
    )
    text_body = "\n".join(lines)

    rows_html = [
        ("Feedback ID", feedback_id),
        ("Assigned Department", department),
        ("Issue Category", issue_category),
        ("Severity", severity_display),
        ("Actionability", actionability_display),
        ("Feedback Source", source_display),
    ]
    if clean_store_id or clean_store_name:
        rows_html.append(("Store", store_display))
    if clean_region:
        rows_html.append(("Region", clean_region))
    rows_html.append(("Submitted At", submitted_at))

    table_rows = "\n".join(
        f"<tr><td style=\"padding:6px 10px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#374151;\">{html.escape(k)}</td>"
        f"<td style=\"padding:6px 10px;border-bottom:1px solid #e5e7eb;color:#111827;\">{html.escape(str(v))}</td></tr>"
        for k, v in rows_html
    )

    html_body = f"""<!DOCTYPE html>
<html>
  <body style="font-family:Arial,Helvetica,sans-serif;color:#111827;background:#f9fafb;padding:20px;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
      <div style="background:#991b1b;color:#ffffff;padding:14px 18px;">
        <h2 style="margin:0;font-size:16px;">HIGH SEVERITY ALERT — Urgent Review Required</h2>
      </div>
      <div style="padding:18px;">
        <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#374151;">
          This feedback was automatically classified as <strong>{html.escape(severity_display)}</strong> severity
          and routed to <strong>{html.escape(department)}</strong> because it requires urgent operational review.
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
          {table_rows}
        </table>
        <div style="background:#fef2f2;border-left:4px solid #991b1b;padding:12px 14px;border-radius:4px;">
          <div style="font-size:12px;font-weight:700;color:#991b1b;margin-bottom:4px;">Original Feedback Message</div>
          <div style="font-size:14px;color:#111827;white-space:pre-wrap;">{html.escape(feedback_text.strip())}</div>
        </div>
      </div>
    </div>
  </body>
</html>"""

    return subject, text_body, html_body


def _send_via_resend(
    *,
    api_key: str,
    from_email: str,
    recipient_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> EmailSendResult:
    payload = {
        "from": from_email,
        "to": [recipient_email],
        "subject": subject,
        "text": text_body,
        "html": html_body,
    }
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "PulseIQ-RT05/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8", errors="replace").strip()
            data = json.loads(raw) if raw else {}
            if not isinstance(data, dict) or not str(data.get("id") or "").strip():
                return EmailSendResult(
                    success=False,
                    provider="resend",
                    error=f"Invalid Resend API response (missing email id): {raw[:200]}",
                )
            msg_id = str(data.get("id")).strip()
            return EmailSendResult(success=True, provider="resend", message_id=msg_id)
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        err_msg = err_body
        try:
            parsed_err = json.loads(err_body)
            if isinstance(parsed_err, dict) and parsed_err.get("message"):
                err_msg = str(parsed_err["message"])
        except json.JSONDecodeError:
            pass
        if exc.code == 403 and "verify a domain" in err_msg.lower():
            err_msg = (
                f"{err_msg} Update EMAIL_FROM in backend .env to a verified sender domain at resend.com/domains."
            )
        return EmailSendResult(
            success=False,
            provider="resend",
            error=f"Resend HTTP {exc.code}: {err_msg}",
        )
    except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
        return EmailSendResult(
            success=False,
            provider="resend",
            error=f"Resend network error: {exc}",
        )


def _send_via_smtp(
    *,
    host: str,
    port: int,
    username: str,
    password: str,
    use_tls: bool,
    from_email: str,
    recipient_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> EmailSendResult:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_email
    msg["To"] = recipient_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    try:
        if port == 465:
            context = ssl.create_default_context()
            with smtplib.SMTP_SSL(host, port, timeout=15, context=context) as server:
                if username and password:
                    server.login(username, password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=15) as server:
                server.ehlo()
                if use_tls:
                    context = ssl.create_default_context()
                    server.starttls(context=context)
                    server.ehlo()
                if username and password:
                    server.login(username, password)
                server.send_message(msg)
        return EmailSendResult(
            success=True,
            provider="smtp",
            message_id=msg.get("Message-ID"),
        )
    except (smtplib.SMTPException, OSError, TimeoutError) as exc:
        return EmailSendResult(
            success=False,
            provider="smtp",
            error=f"SMTP error: {exc}",
        )


def send_email(
    *,
    recipient_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> EmailSendResult:
    """Send an email using the configured backend provider (Resend or SMTP)."""
    provider_pref = _get_config_value("EMAIL_PROVIDER", "auto").lower()
    resend_key = _get_config_value("RESEND_API_KEY")
    smtp_host = _get_config_value("SMTP_HOST")
    smtp_port_raw = _get_config_value("SMTP_PORT", "587")
    smtp_user = _get_config_value("SMTP_USER")
    smtp_password = _get_config_value("SMTP_PASSWORD")
    smtp_use_tls = _get_config_value("SMTP_USE_TLS", "true").lower() not in {"false", "0", "no"}
    from_email = _get_config_value("EMAIL_FROM") or _get_config_value("RESEND_FROM_EMAIL") or smtp_user

    if not _is_valid_email(recipient_email):
        return EmailSendResult(success=False, provider="none", error="Invalid recipient email address.")

    if not from_email:
        return EmailSendResult(
            success=False,
            provider=provider_pref,
            error="Missing EMAIL_FROM (or SMTP_USER) sender address in backend environment.",
        )

    if not _is_valid_email(from_email, allow_display_name=True):
        return EmailSendResult(
            success=False,
            provider=provider_pref,
            error=f"Invalid EMAIL_FROM sender address: '{from_email}'.",
        )

    use_resend = provider_pref == "resend" or (provider_pref == "auto" and bool(resend_key))
    if use_resend:
        if not resend_key:
            return EmailSendResult(
                success=False,
                provider="resend",
                error="EMAIL_PROVIDER is set to resend, but RESEND_API_KEY is missing.",
            )
        return _send_via_resend(
            api_key=resend_key,
            from_email=from_email,
            recipient_email=recipient_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
        )

    use_smtp = provider_pref == "smtp" or (provider_pref == "auto" and bool(smtp_host))
    if use_smtp:
        if not smtp_host:
            return EmailSendResult(
                success=False,
                provider="smtp",
                error="EMAIL_PROVIDER is set to smtp, but SMTP_HOST is missing.",
            )
        try:
            smtp_port = int(smtp_port_raw)
        except ValueError:
            smtp_port = 587
        return _send_via_smtp(
            host=smtp_host,
            port=smtp_port,
            username=smtp_user,
            password=smtp_password,
            use_tls=smtp_use_tls,
            from_email=from_email,
            recipient_email=recipient_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
        )

    return EmailSendResult(
        success=False,
        provider="none",
        error="Email provider is not configured. Set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASSWORD.",
    )
