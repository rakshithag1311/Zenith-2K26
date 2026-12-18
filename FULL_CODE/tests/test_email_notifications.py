"""Tests for automatic high-severity department email notifications."""
from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from ml import api as api_module
from ml import email_service, supabase_store
from ml.api import DepartmentEmailsUpdateRequest, PredictRequest
from ml.email_service import (
    EmailSendResult,
    build_high_severity_email,
    get_department_email_map,
    resolve_department_recipient,
    send_email,
    should_trigger_high_severity_email,
)


class InMemoryNotificationStore:
    """In-memory mock of Supabase tables for isolated end-to-end API testing."""

    def __init__(self) -> None:
        self.feedback_records = []
        self.ml_predictions = []
        self.action_items = []
        self.email_notifications = {}
        self.seq = 0

    def save_feedback(self, **kwargs):
        self.seq += 1
        fb_id = f"fb-{self.seq}"
        pred_id = f"pred-{self.seq}"
        act_id = f"act-{self.seq}"
        fb = {
            "id": fb_id,
            "user_id": kwargs["user_id"],
            "feedback_text": kwargs["feedback_text"],
            "source": kwargs["source"],
            "store_id": kwargs["store_id"],
            "region": kwargs["region"],
            "submitter_role": kwargs["submitter_role"],
            "source_type": kwargs["source_type"],
            "created_at": "2026-12-18T12:00:00+00:00",
        }
        pred = {
            "id": pred_id,
            "feedback_id": fb_id,
            "issue_type": kwargs["issue_type"],
            "severity": kwargs["severity"],
            "actionable": bool(kwargs["actionable"] == 1),
            "department": kwargs["department"],
            "confidence": kwargs["confidence"],
        }
        act = {
            "id": act_id,
            "prediction_id": pred_id,
            "assigned_department": kwargs["department"],
            "status": "Pending",
        }
        self.feedback_records.append(fb)
        self.ml_predictions.append(pred)
        self.action_items.append(act)
        return {"feedback_record": fb, "ml_prediction": pred, "action_item": act}

    def fetch_notification(self, access_token: str, user_id: str, feedback_id: str):
        row = self.email_notifications.get(str(feedback_id))
        if row and row["user_id"] == user_id:
            return dict(row)
        return None

    def upsert_notification(
        self,
        access_token: str,
        user_id: str,
        feedback_id: str,
        assigned_department: str,
        recipient_email,
        status: str,
        subject=None,
        provider=None,
        provider_message_id=None,
        error_message=None,
        attempts: int = 0,
        sent_at=None,
    ):
        row = {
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
        }
        self.email_notifications[str(feedback_id)] = row
        return dict(row)

    def fetch_records(self, access_token: str, user_id: str, auth_role: str | None = None):
        is_staff = str(auth_role or "").lower() in {"employee", "manager", "admin"}
        return {
            "feedback_records": list(self.feedback_records)
            if is_staff
            else [r for r in self.feedback_records if r["user_id"] == user_id],
            "ml_predictions": list(self.ml_predictions),
            "action_items": list(self.action_items),
            "email_notifications": list(self.email_notifications.values())
            if is_staff
            else [n for n in self.email_notifications.values() if n["user_id"] == user_id],
        }


class EmailNotificationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.store = InMemoryNotificationStore()
        api_module._IN_MEMORY_EMAIL_NOTIFS.clear()
        self._local_cfg_patch = patch("ml.email_service._load_local_email_config", return_value={})
        self._local_cfg_patch.start()
        self.addCleanup(self._local_cfg_patch.stop)
        self.dept_env = {
            "DEPT_EMAIL_STORE_OPS": "ops-test@example.com",
            "DEPT_EMAIL_SUPPLY_CHAIN": "supply-test@example.com",
            "DEPT_EMAIL_MERCHANDISING": "merch-test@example.com",
            "DEPT_EMAIL_DIGITAL": "digital-test@example.com",
            "DEPT_EMAIL_HR": "hr-test@example.com",
            "ALERT_TEST_EMAIL": "",
        }

    def test_1_all_five_department_routes_end_to_end_via_real_ml(self) -> None:
        sent_calls = []

        def fake_send_email(*, recipient_email, subject, text_body, html_body):
            sent_calls.append((recipient_email, subject, text_body))
            return EmailSendResult(success=True, provider="resend", message_id=f"msg-{len(sent_calls)}")

        cases = [
            (
                "Store Operations",
                "ops-test@example.com",
                "employee",
                "staff_shift_note",
                "The freezer is not working and ice cream is melting in ST-BLR-01.",
            ),
            (
                "Supply Chain",
                "supply-test@example.com",
                "customer",
                "call_centre_ticket",
                "Agent: good afternoon saffron customer care sneha speaking Customer: ordered for the 5-7 pm slot delivery came the next morning also half the things on my list were out of stock Agent: may I have your registered mobile number Customer: my number is [PHONE] saffron market jayanagar third complaint this month and still nothing is fixed Agent: thank you for letting [inaudible] us know I have raised it with the concerned team",
            ),
            (
                "Merchandising",
                "merch-test@example.com",
                "customer",
                "online_review",
                "Found glass piece contamination inside sealed snack packet bought at ST-BLR-01.",
            ),
            (
                "Digital",
                "digital-test@example.com",
                "customer",
                "online_review",
                "maglya Shanivari geli hoti. Ya app var payment cha bharosa nahi. Ya mahinyatli tisri complaint, ajun kahich durust nahi. Khup vait anbhav. Management karvai karel ashi apeksha.",
            ),
            (
                "HR",
                "hr-test@example.com",
                "customer",
                "online_review",
                "Cashier was very rude and harassed customer at billing counter in ST-BLR-01.",
            ),
        ]

        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(os.environ, self.dept_env, clear=False),
            patch.object(api_module, "verify_user_jwt", return_value={"id": "user-1", "email": "u@example.com"}),
            patch.object(api_module, "_resolve_authenticated_role", return_value=("manager", None)),
            patch.object(api_module, "upsert_profile", return_value={"id": "user-1"}),
            patch.object(api_module, "save_feedback_prediction_and_action", side_effect=self.store.save_feedback),
            patch.object(api_module, "fetch_email_notification_by_feedback_id", side_effect=self.store.fetch_notification),
            patch.object(api_module, "upsert_email_notification", side_effect=self.store.upsert_notification),
            patch.object(api_module, "send_email", side_effect=fake_send_email),
        ):
            for expected_dept, expected_email, role, channel, text in cases:
                data = api_module.predict_single_feedback(
                    PredictRequest(
                        text=text,
                        channel=channel,
                        submitter_role=role,
                        store_id="ST-BLR-01",
                    ),
                    authorization="Bearer test-token",
                )
                self.assertEqual(data["outcome_status"], "recognised", f"Unexpected outcome for {expected_dept}")
                self.assertEqual(data["department"], expected_dept)
                self.assertIn(data["severity"].lower(), {"high", "critical"})
                self.assertIsNotNone(data["emailNotification"], f"No notification for {expected_dept}")
                self.assertEqual(data["emailNotification"]["status"], "sent")
                self.assertEqual(data["emailNotification"]["recipientEmail"], expected_email)
                self.assertTrue(data["emailNotification"]["recipientConfigured"])

            # Verify Low and Medium severity real ML inputs do NOT send emails
            for non_urgent_text, non_urgent_ch in [
                ("Parking area is slightly crowded on weekends at ST-BLR-01.", "online_review"),
                (
                    "Agent: Namaskar, Saffron Retail, main Rahul, aapki kya sahayata karun? Customer: 7-9 am slot ke liye order kiya tha, delivery late aaya",
                    "call_centre_ticket",
                ),
                ("asdfghjkl qwerty zxcvbnm", "online_review"),
            ]:
                non_urgent = api_module.predict_single_feedback(
                    PredictRequest(text=non_urgent_text, channel=non_urgent_ch, store_id="ST-BLR-01"),
                    authorization="Bearer test-token",
                )
                self.assertIsNone(non_urgent["emailNotification"])

        self.assertEqual(len(sent_calls), 5)

    def test_1b_all_five_department_mappings_and_email_content(self) -> None:
        with patch.dict(os.environ, self.dept_env, clear=False):
            mapping = get_department_email_map()
            self.assertEqual(mapping["Store Operations"], "ops-test@example.com")
            self.assertEqual(mapping["Supply Chain"], "supply-test@example.com")
            self.assertEqual(mapping["Merchandising"], "merch-test@example.com")
            self.assertEqual(mapping["Digital"], "digital-test@example.com")
            self.assertEqual(mapping["HR"], "hr-test@example.com")

            canon, email, err = resolve_department_recipient("Store Ops")
            self.assertEqual(canon, "Store Operations")
            self.assertEqual(email, "ops-test@example.com")
            self.assertIsNone(err)

            subject, text_body, html_body = build_high_severity_email(
                feedback_id="fb-99",
                feedback_text="Freezer failed and dairy is spoiling",
                submitter_role="employee",
                source_type="staff_shift_note",
                issue_category="IT10: Freezer / chiller breakdown",
                severity="High",
                actionable=True,
                store_id="ST-BLR-01",
                store_name="Indiranagar Store",
                region="South",
                department="Store Operations",
                submitted_at="2026-12-18T12:00:00Z",
            )
            self.assertEqual(
                subject,
                "[HIGH SEVERITY ALERT] - IT10: Freezer / chiller breakdown - Indiranagar Store (ST-BLR-01)",
            )
            self.assertIn("fb-99", text_body)
            self.assertIn("Store Operations", text_body)
            self.assertIn("urgent review", text_body.lower())
            self.assertIn("Freezer failed", html_body)

    def test_2_low_and_medium_do_not_trigger_and_irrelevant_uncertain_do_not_trigger(self) -> None:
        self.assertFalse(should_trigger_high_severity_email("recognised", "low", "Store Operations"))
        self.assertFalse(should_trigger_high_severity_email("recognised", "medium", "Digital"))
        self.assertFalse(should_trigger_high_severity_email("irrelevant", "high", "Store Operations"))
        self.assertFalse(should_trigger_high_severity_email("new_retail_review", "high", "Needs Manual Review"))
        self.assertTrue(should_trigger_high_severity_email("recognised", "high", "Store Operations"))
        self.assertTrue(should_trigger_high_severity_email("recognised", "critical", "HR"))

    def test_3_and_4_customer_and_employee_high_severity_dynamic_routing(self) -> None:
        sent_calls = []

        def fake_send_email(*, recipient_email, subject, text_body, html_body):
            sent_calls.append((recipient_email, subject))
            return EmailSendResult(success=True, provider="resend", message_id="msg-123")

        with (
            patch.dict(os.environ, self.dept_env, clear=False),
            patch.object(api_module, "verify_user_jwt", return_value={"id": "user-1", "email": "u@example.com"}),
            patch.object(api_module, "upsert_profile", return_value={"id": "user-1"}),
            patch.object(api_module, "save_feedback_prediction_and_action", side_effect=self.store.save_feedback),
            patch.object(api_module, "fetch_email_notification_by_feedback_id", side_effect=self.store.fetch_notification),
            patch.object(api_module, "upsert_email_notification", side_effect=self.store.upsert_notification),
            patch.object(api_module, "send_email", side_effect=fake_send_email),
        ):
            # Employee submission -> Freezer issue -> Store Operations
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("employee", None)):
                data_emp = api_module.predict_single_feedback(
                    PredictRequest(
                        text="The freezer is not working and ice cream is melting in ST-BLR-01.",
                        channel="staff_shift_note",
                        store_id="ST-BLR-01",
                    ),
                    authorization="Bearer test-token",
                )
            self.assertFalse(data_emp["customer_safe"])
            self.assertEqual(data_emp["department"], "Store Operations")
            self.assertEqual(data_emp["emailNotification"]["status"], "sent")
            self.assertEqual(data_emp["emailNotification"]["recipientEmail"], "ops-test@example.com")

            # Customer submission -> Food safety / allergen
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("customer", None)):
                data_cust = api_module.predict_single_feedback(
                    PredictRequest(
                        text="Food safety issue: expired allergen label on packaged snack at ST-BLR-01.",
                        channel="in_app",
                        store_id="ST-BLR-01",
                    ),
                    authorization="Bearer test-token",
                )
            self.assertTrue(data_cust["customer_safe"])
            self.assertNotIn("recipientEmail", data_cust)
            self.assertTrue(data_cust["emailRouted"])
            self.assertIn("forwarded", data_cust["confirmation_message"].lower())

        self.assertEqual(len(sent_calls), 2)

    def test_5_6_7_failure_tracking_safe_retry_and_duplicate_prevention(self) -> None:
        send_attempts = {"count": 0}

        def flaky_send_email(*, recipient_email, subject, text_body, html_body):
            send_attempts["count"] += 1
            if send_attempts["count"] == 1:
                return EmailSendResult(success=False, provider="smtp", error="SMTP timeout")
            return EmailSendResult(success=True, provider="smtp", message_id="smtp-ok-1")

        with (
            patch.dict(os.environ, self.dept_env, clear=False),
            patch.object(api_module, "verify_user_jwt", return_value={"id": "user-1", "email": "u@example.com"}),
            patch.object(api_module, "_resolve_authenticated_role", return_value=("manager", None)),
            patch.object(api_module, "upsert_profile", return_value={"id": "user-1"}),
            patch.object(api_module, "save_feedback_prediction_and_action", side_effect=self.store.save_feedback),
            patch.object(api_module, "fetch_email_notification_by_feedback_id", side_effect=self.store.fetch_notification),
            patch.object(api_module, "upsert_email_notification", side_effect=self.store.upsert_notification),
            patch.object(api_module, "fetch_user_supabase_records", side_effect=self.store.fetch_records),
            patch.object(api_module, "send_email", side_effect=flaky_send_email),
        ):
            # Initial submission fails email send, but feedback submission STILL succeeds
            body = api_module.predict_single_feedback(
                PredictRequest(
                    text="Freezer is broken and spoiled food is leaking.",
                    channel="online_review",
                ),
                authorization="Bearer test-token",
            )
            self.assertTrue(body["savedToSupabase"])
            self.assertEqual(body["emailNotification"]["status"], "failed")
            self.assertEqual(body["emailNotification"]["error"], "SMTP timeout")
            fb_id = body["supabaseIds"]["feedback_id"]

            # Retry succeeds and updates status to sent
            retry_res = api_module.retry_high_severity_email_notification(
                fb_id,
                authorization="Bearer test-token",
            )
            self.assertEqual(retry_res["emailNotification"]["status"], "sent")
            self.assertEqual(retry_res["emailNotification"]["attempts"], 2)

            # Second retry is blocked as duplicate without calling send_email again
            dup_res = api_module.retry_high_severity_email_notification(
                fb_id,
                authorization="Bearer test-token",
            )
            self.assertTrue(dup_res["emailNotification"]["duplicatePrevented"])
            self.assertEqual(send_attempts["count"], 2)

    def test_8_missing_department_email_configuration_handled_without_fake_success(self) -> None:
        empty_env = {
            "DEPT_EMAIL_STORE_OPS": "",
            "DEPT_EMAIL_SUPPLY_CHAIN": "",
            "DEPT_EMAIL_MERCHANDISING": "",
            "DEPT_EMAIL_DIGITAL": "",
            "DEPT_EMAIL_HR": "",
            "ALERT_TEST_EMAIL": "",
        }
        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(os.environ, empty_env, clear=False),
            patch.object(api_module, "verify_user_jwt", return_value={"id": "user-1", "email": "u@example.com"}),
            patch.object(api_module, "_resolve_authenticated_role", return_value=("customer", None)),
            patch.object(api_module, "upsert_profile", return_value={"id": "user-1"}),
            patch.object(api_module, "save_feedback_prediction_and_action", side_effect=self.store.save_feedback),
            patch.object(api_module, "fetch_email_notification_by_feedback_id", side_effect=self.store.fetch_notification),
            patch.object(api_module, "upsert_email_notification", side_effect=self.store.upsert_notification),
        ):
            data = api_module.predict_single_feedback(
                PredictRequest(
                    text="Freezer is broken in store and ice cream is melting.",
                    channel="in_app",
                ),
                authorization="Bearer test-token",
            )
            self.assertFalse(data["emailRouted"])
            self.assertNotIn("forwarded", data["confirmation_message"].lower().split("could not")[0])
            saved_notif = list(self.store.email_notifications.values())[0]
            self.assertEqual(saved_notif["status"], "failed")
            self.assertIn("Missing recipient email configuration", saved_notif["error_message"])

    def test_9_resend_error_handling_for_missing_key_sender_and_invalid_email(self) -> None:
        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(
                os.environ,
                {
                    "EMAIL_PROVIDER": "resend",
                    "EMAIL_FROM": "",
                    "RESEND_API_KEY": "",
                    "DEPT_EMAIL_HR": "not-an-email",
                    "ALERT_TEST_EMAIL": "",
                },
                clear=False,
            ),
        ):
            _, _, err_invalid = resolve_department_recipient("HR")
            self.assertIn("Invalid recipient email address", err_invalid or "")

            res_no_from = send_email(
                recipient_email="ops@example.com",
                subject="Test",
                text_body="Body",
                html_body="<p>Body</p>",
            )
            self.assertFalse(res_no_from.success)
            self.assertIn("EMAIL_FROM", res_no_from.error or "")

        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(
                os.environ,
                {
                    "EMAIL_PROVIDER": "resend",
                    "EMAIL_FROM": "onboarding@resend.dev",
                    "RESEND_API_KEY": "",
                },
                clear=False,
            ),
        ):
            res_no_key = send_email(
                recipient_email="ops@example.com",
                subject="Test",
                text_body="Body",
                html_body="<p>Body</p>",
            )
            self.assertFalse(res_no_key.success)
            self.assertIn("RESEND_API_KEY", res_no_key.error or "")

    def test_10_production_mode_ignores_alert_test_email_unless_explicitly_enabled(self) -> None:
        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(
                os.environ,
                {
                    "DEPT_EMAIL_STORE_OPS": "",
                    "ALERT_TEST_EMAIL": "personal-test@example.com",
                    "EMAIL_TEST_MODE": "false",
                },
                clear=False,
            ),
        ):
            _, email_prod, err_prod = resolve_department_recipient("Store Operations")
            self.assertIsNone(email_prod)
            self.assertIn("DEPT_EMAIL_STORE_OPS", err_prod or "")

        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(
                os.environ,
                {
                    "DEPT_EMAIL_STORE_OPS": "",
                    "ALERT_TEST_EMAIL": "personal-test@example.com",
                    "EMAIL_TEST_MODE": "true",
                },
                clear=False,
            ),
        ):
            _, email_test, err_test = resolve_department_recipient("Store Operations")
            self.assertEqual(email_test, "personal-test@example.com")
            self.assertIsNone(err_test)

        # Even when DEPT_EMAIL_* is set, explicit EMAIL_TEST_MODE="true" overrides to ALERT_TEST_EMAIL
        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(
                os.environ,
                {
                    "DEPT_EMAIL_STORE_OPS": "dept-ops@example.com",
                    "ALERT_TEST_EMAIL": "personal-test@example.com",
                    "EMAIL_TEST_MODE": "true",
                },
                clear=False,
            ),
        ):
            _, email_override, err_override = resolve_department_recipient("Store Operations")
            self.assertEqual(email_override, "personal-test@example.com")
            self.assertIsNone(err_override)

    def test_11_config_status_endpoint_is_secret_free_and_blocks_customers(self) -> None:
        from fastapi import HTTPException

        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(
                os.environ,
                {
                    **self.dept_env,
                    "EMAIL_PROVIDER": "resend",
                    "EMAIL_FROM": "onboarding@resend.dev",
                    "RESEND_API_KEY": "re_secret_should_never_leak",
                    "EMAIL_TEST_MODE": "false",
                },
                clear=False,
            ),
            patch.object(api_module, "verify_user_jwt", return_value={"id": "user-1", "email": "u@example.com"}),
        ):
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("manager", None)):
                status_mgr = api_module.get_notifications_config_status(authorization="Bearer test-token")
                self.assertTrue(status_mgr["apiKeyConfigured"])
                self.assertTrue(status_mgr["senderConfigured"])
                self.assertFalse(status_mgr["testMode"])
                self.assertEqual(len(status_mgr["departments"]), 5)
                self.assertEqual(status_mgr["departments"][0]["email"], "ops-test@example.com")
                self.assertNotIn("re_secret_should_never_leak", str(status_mgr))

            with patch.object(api_module, "_resolve_authenticated_role", return_value=("employee", None)):
                status_emp = api_module.get_notifications_config_status(authorization="Bearer test-token")
                self.assertTrue(status_emp["apiKeyConfigured"])
                self.assertNotIn("re_secret_should_never_leak", str(status_emp))
                self.assertNotIn("ops-test@example.com", str(status_emp))

            with patch.object(api_module, "_resolve_authenticated_role", return_value=("customer", None)):
                with self.assertRaises(HTTPException) as ctx:
                    api_module.get_notifications_config_status(authorization="Bearer test-token")
                self.assertEqual(ctx.exception.status_code, 403)

    def test_12_dashboard_assignment_consistency_and_manual_review_preservation(self) -> None:
        user_id = "user-emp-1"
        raw_records = {
            "feedback_records": [
                {
                    "id": "fb-ops",
                    "user_id": user_id,
                    "feedback_text": "The freezer is not working in our store and ice cream is melting.",
                    "source": "staff_shift_note",
                    "submitter_role": "employee",
                    "source_type": "staff_shift_note",
                    "store_id": None,
                    "region": None,
                    "created_at": "2026-12-18T13:10:00+00:00",
                },
                {
                    "id": "fb-sup",
                    "user_id": user_id,
                    "feedback_text": "Dairy shelf is empty, milk cartons ran out during morning rush.",
                    "source": "staff_shift_note",
                    "submitter_role": "employee",
                    "source_type": "staff_shift_note",
                    "store_id": "UNASSIGNED",
                    "region": "south",
                    "created_at": "2026-12-18T13:05:00+00:00",
                },
                {
                    "id": "fb-uncertain",
                    "user_id": user_id,
                    "feedback_text": "light issues",
                    "source": "staff_shift_note",
                    "submitter_role": "employee",
                    "source_type": "staff_shift_note",
                    "store_id": None,
                    "region": "south",
                    "created_at": "2026-12-17T12:00:00+00:00",
                },
            ],
            "ml_predictions": [
                {
                    "id": "pred-ops",
                    "feedback_id": "fb-ops",
                    "issue_type": "IT10: Refrigeration / cold-chain failure",
                    "severity": "High",
                    "actionable": True,
                    "department": "Store Operations",
                    "confidence": 0.68,
                },
                {
                    "id": "pred-sup",
                    "feedback_id": "fb-sup",
                    "issue_type": "IT14: Out of stock / empty shelves",
                    "severity": "Low",
                    "actionable": True,
                    "department": "Supply Chain",
                    "confidence": 0.85,
                },
                {
                    "id": "pred-uncertain",
                    "feedback_id": "fb-uncertain",
                    "issue_type": "UNCERTAIN: Needs Review",
                    "severity": "Low",
                    "actionable": False,
                    "department": "Needs Manual Review",
                    "confidence": 0.28,
                },
            ],
            "action_items": [
                {
                    "id": "act-ops",
                    "prediction_id": "pred-ops",
                    "assigned_department": "Store Operations",
                    "assigned_to": "Ankitha Patel",
                    "status": "In Progress",
                    "action_description": "Review IT10: Refrigeration / cold-chain failure for store/digital.",
                    "created_at": "2026-12-18T13:10:00+00:00",
                },
                {
                    "id": "act-sup",
                    "prediction_id": "pred-sup",
                    "assigned_department": "Supply Chain",
                    "assigned_to": None,
                    "status": "Pending",
                    "action_description": "Review IT14: Out of stock / empty shelves for store/digital.",
                    "created_at": "2026-12-18T13:05:00+00:00",
                },
            ],
            "email_notifications": [],
        }

        with (
            patch.object(api_module, "verify_user_jwt", return_value={"id": user_id, "email": "emp@example.com"}),
            patch.object(api_module, "fetch_user_supabase_records", return_value=raw_records),
        ):
            dash = api_module.get_user_dashboard(authorization="Bearer test-token")

        by_id = {e["id"]: e for e in dash["feedbackEntries"]}
        ops = by_id["fb-ops"]
        sup = by_id["fb-sup"]
        unc = by_id["fb-uncertain"]

        # Store ID missing or legacy "UNASSIGNED" normalizes cleanly without confusing assignment
        self.assertEqual(ops["storeId"], "")
        self.assertEqual(ops["storeName"], "Store Unspecified")
        self.assertEqual(sup["storeId"], "")
        self.assertEqual(sup["storeName"], "Store Unspecified")

        # Valid departments get explicit assignment synced with action_items
        self.assertEqual(ops["assignedDepartment"], "Store Operations")
        self.assertEqual(ops["assignedOwner"], "Ankitha Patel")
        self.assertEqual(ops["assignmentStatus"], "Assigned")
        self.assertEqual(ops["actionId"], "act-ops")
        self.assertEqual(ops["actionStatus"], "In Progress")
        self.assertTrue(ops["verified"])

        self.assertEqual(sup["assignedDepartment"], "Supply Chain")
        self.assertEqual(sup["assignedOwner"], "Supply Chain Team")
        self.assertEqual(sup["assignmentStatus"], "Assigned")
        self.assertEqual(sup["actionId"], "act-sup")
        self.assertEqual(sup["actionStatus"], "Pending")

        # Uncertain records genuinely remain unassigned & flagged for manual review
        self.assertIsNone(unc["assignedDepartment"])
        self.assertEqual(unc["assignedOwner"], "Unassigned")
        self.assertEqual(unc["assignmentStatus"], "Manual Review")
        self.assertFalse(unc["verified"])
        self.assertIsNone(unc["actionId"])

    def test_13_supabase_store_saves_assigned_to_and_falls_back_gracefully(self) -> None:
        recorded_calls = []

        def fake_request_json(full_url, anon_key, access_token=None, method="GET", payload=None, extra_headers=None):
            recorded_calls.append((method, full_url, payload))
            if method == "POST" and "/rest/v1/feedback_records" in full_url:
                return [{"id": "fb-new", "created_at": "2026-12-18T13:15:00Z"}]
            if method == "POST" and "/rest/v1/ml_predictions" in full_url:
                return [{"id": "pred-new"}]
            if method == "GET" and "/rest/v1/feedback_records" in full_url:
                return [{"id": "fb-new", "feedback_text": "Milk out of stock", "store_id": None}]
            if method == "GET" and "/rest/v1/ml_predictions" in full_url:
                return [{"id": "pred-new", "feedback_id": "fb-new"}]
            if method == "GET" and "/rest/v1/action_items" in full_url:
                return []
            if method == "POST" and "/rest/v1/action_items" in full_url:
                # Simulate schema missing `assigned_to` on first attempt
                if payload and "assigned_to" in payload and not getattr(fake_request_json, "dropped_once", False):
                    fake_request_json.dropped_once = True
                    raise supabase_store.SupabaseRLSBlockedError(
                        400, "Could not find the 'assigned_to' column of 'action_items'"
                    )
                return [{"id": "act-new", **(payload or {})}]
            return []

        with (
            patch("ml.supabase_store.get_supabase_config", return_value=("https://example.supabase.co", "anon-key")),
            patch("ml.supabase_store._request_json", side_effect=fake_request_json),
        ):
            res = supabase_store.save_feedback_prediction_and_action(
                access_token="tok",
                user_id="user-1",
                feedback_text="Milk out of stock",
                source="staff_shift_note",
                store_id=None,
                region="south",
                issue_type="IT14: Out of stock / empty shelves",
                severity="High",
                actionable=1,
                department="Supply Chain",
                confidence=0.91,
                action_description="Review IT14",
                submitter_role="employee",
            )

        act_posts = [p for m, u, p in recorded_calls if m == "POST" and "/rest/v1/action_items" in u]
        self.assertEqual(len(act_posts), 2)
        self.assertEqual(act_posts[0]["assigned_to"], "Supply Chain Team")
        self.assertEqual(act_posts[0]["priority"], "High")
        self.assertNotIn("assigned_to", act_posts[1])
        self.assertEqual(res["action_item"]["id"], "act-new")

    def test_14_in_memory_fallback_prevents_duplicate_send_when_table_missing(self) -> None:
        sent_calls = []

        def fake_send_email(*, recipient_email, subject, text_body, html_body):
            sent_calls.append(recipient_email)
            return EmailSendResult(success=True, provider="resend", message_id="msg-mem-1")

        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(os.environ, self.dept_env, clear=False),
            patch.object(api_module, "fetch_email_notification_by_feedback_id", return_value=None),
            patch.object(api_module, "upsert_email_notification", return_value=None),
            patch.object(api_module, "send_email", side_effect=fake_send_email),
        ):
            first = api_module._dispatch_high_severity_email(
                access_token="tok",
                user_id="user-mem",
                feedback_id="fb-mem-1",
                feedback_text="Freezer broken in ST-BLR-01",
                submitter_role="employee",
                source_type="staff_shift_note",
                issue_category="IT10: Refrigeration / cold-chain failure",
                severity="High",
                actionable=True,
                store_id="ST-BLR-01",
                store_name="Indiranagar Store",
                region="south",
                department="Store Operations",
                submitted_at="2026-12-18T13:20:00Z",
            )
            second = api_module._dispatch_high_severity_email(
                access_token="tok",
                user_id="user-mem",
                feedback_id="fb-mem-1",
                feedback_text="Freezer broken in ST-BLR-01",
                submitter_role="employee",
                source_type="staff_shift_note",
                issue_category="IT10: Refrigeration / cold-chain failure",
                severity="High",
                actionable=True,
                store_id="ST-BLR-01",
                store_name="Indiranagar Store",
                region="south",
                department="Store Operations",
                submitted_at="2026-12-18T13:20:00Z",
            )

        self.assertEqual(first["status"], "sent")
        self.assertFalse(first["duplicatePrevented"])
        self.assertEqual(second["status"], "sent")
        self.assertTrue(second["duplicatePrevented"])
        self.assertEqual(len(sent_calls), 1)

    def test_15_settings_department_email_persistence_validation_and_retry(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_env = Path(tmpdir) / ".env"
            tmp_env.write_text(
                'EMAIL_PROVIDER="resend"\n'
                'EMAIL_FROM="alerts@verified.example.com"\n'
                'RESEND_API_KEY="re_test_secret_123"\n'
                'DEPT_EMAIL_STORE_OPS=""\n',
                encoding="utf-8",
            )

            sent_calls = []

            def fake_send_email(*, recipient_email, subject, text_body, html_body):
                sent_calls.append((recipient_email, subject))
                return EmailSendResult(success=True, provider="resend", message_id="msg-settings-1")

            def patched_load_env():
                values = {}
                for raw_line in tmp_env.read_text(encoding="utf-8-sig").splitlines():
                    line = raw_line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    k, v = line.split("=", 1)
                    values[k.strip()] = v.strip().strip('"').strip("'")
                return values

            orig_save = email_service.save_department_email_config

            def save_to_tmp(updates, *, env_path=None, **kwargs):
                return orig_save(updates, env_path=tmp_env, **kwargs)

            env_keys_to_restore = [
                "EMAIL_PROVIDER",
                "EMAIL_FROM",
                "RESEND_API_KEY",
                "DEPT_EMAIL_STORE_OPS",
                "DEPT_EMAIL_SUPPLY_CHAIN",
                "DEPT_EMAIL_MERCHANDISING",
                "DEPT_EMAIL_DIGITAL",
                "DEPT_EMAIL_HR",
                "ALERT_TEST_EMAIL",
                "EMAIL_TEST_MODE",
            ]
            snapshot = {k: os.environ.get(k) for k in env_keys_to_restore}
            for k in env_keys_to_restore:
                os.environ.pop(k, None)

            try:
                with (
                    patch("ml.email_service._load_env_file", side_effect=patched_load_env),
                    patch("ml.supabase_store._load_env_file", side_effect=patched_load_env),
                    patch.object(api_module, "save_department_email_config", side_effect=save_to_tmp),
                    patch.object(api_module, "verify_user_jwt", return_value={"id": "mgr-1", "email": "mgr@example.com"}),
                    patch.object(api_module, "upsert_profile", return_value={"id": "mgr-1"}),
                    patch.object(api_module, "upsert_department_email_settings_in_supabase", return_value=True),
                    patch.object(api_module, "fetch_department_email_settings_from_supabase", return_value=None),
                    patch.object(api_module, "save_feedback_prediction_and_action", side_effect=self.store.save_feedback),
                    patch.object(api_module, "fetch_email_notification_by_feedback_id", side_effect=self.store.fetch_notification),
                    patch.object(api_module, "upsert_email_notification", side_effect=self.store.upsert_notification),
                    patch.object(api_module, "fetch_user_supabase_records", side_effect=self.store.fetch_records),
                    patch.object(api_module, "send_email", side_effect=fake_send_email),
                ):
                    # 1. Submit high-severity Store Ops note while DEPT_EMAIL_STORE_OPS is blank
                    with patch.object(api_module, "_resolve_authenticated_role", return_value=("manager", None)):
                        initial = api_module.predict_single_feedback(
                            PredictRequest(
                                text="The freezer is not working and ice cream is melting at ST-BLR-01.",
                                channel="staff_shift_note",
                                store_id="ST-BLR-01",
                            ),
                            authorization="Bearer mgr-token",
                        )
                    fb_id = initial["supabaseIds"]["feedback_id"]
                    self.assertEqual(initial["emailNotification"]["status"], "failed")
                    self.assertFalse(initial["emailNotification"]["recipientConfigured"])
                    self.assertEqual(initial["emailNotification"]["missingEnvVar"], "DEPT_EMAIL_STORE_OPS")

                    # 2. Customer and Employee cannot mutate Settings department emails
                    for restricted_role in ("customer", "employee"):
                        with patch.object(api_module, "_resolve_authenticated_role", return_value=(restricted_role, None)):
                            with self.assertRaises(HTTPException) as exc_ctx:
                                api_module.update_department_email_settings(
                                    DepartmentEmailsUpdateRequest(
                                        emails={"Store Operations": "ops-real@retail.example.com"}
                                    ),
                                    authorization="Bearer token",
                                )
                            self.assertEqual(exc_ctx.exception.status_code, 403)

                    # 3. Invalid email format rejected with 400
                    with patch.object(api_module, "_resolve_authenticated_role", return_value=("manager", None)):
                        with self.assertRaises(HTTPException) as bad_ctx:
                            api_module.update_department_email_settings(
                                DepartmentEmailsUpdateRequest(emails={"Store Operations": "not-valid-email"}),
                                authorization="Bearer mgr-token",
                            )
                        self.assertEqual(bad_ctx.exception.status_code, 400)

                        # 4. Manager saves all 5 valid emails via Settings endpoint
                        saved = api_module.update_department_email_settings(
                            DepartmentEmailsUpdateRequest(
                                emails={
                                    "Store Operations": "ops-real@retail.example.com",
                                    "Supply Chain": "supply-real@retail.example.com",
                                    "Merchandising": "merch-real@retail.example.com",
                                    "Digital": "digital-real@retail.example.com",
                                    "HR": "hr-real@retail.example.com",
                                }
                            ),
                            authorization="Bearer mgr-token",
                        )
                        self.assertTrue(saved["savedToBackendEnv"])
                        self.assertEqual(
                            saved["config"]["departments"][0]["email"],
                            "ops-real@retail.example.com",
                        )
                        self.assertNotIn("re_test_secret_123", str(saved))
                        self.assertIn('RESEND_API_KEY="re_test_secret_123"', tmp_env.read_text(encoding="utf-8"))

                        # Simulate fresh backend restart by clearing process env and reloading from .env
                        for k in (
                            "DEPT_EMAIL_STORE_OPS",
                            "DEPT_EMAIL_SUPPLY_CHAIN",
                            "DEPT_EMAIL_MERCHANDISING",
                            "DEPT_EMAIL_DIGITAL",
                            "DEPT_EMAIL_HR",
                        ):
                            os.environ.pop(k, None)
                        reloaded = api_module.get_notifications_config_status(authorization="Bearer mgr-token")
                        reloaded_map = {d["department"]: d["email"] for d in reloaded["departments"]}
                        self.assertEqual(reloaded_map["Store Operations"], "ops-real@retail.example.com")
                        self.assertEqual(reloaded_map["Supply Chain"], "supply-real@retail.example.com")
                        self.assertEqual(reloaded_map["Merchandising"], "merch-real@retail.example.com")
                        self.assertEqual(reloaded_map["Digital"], "digital-real@retail.example.com")
                        self.assertEqual(reloaded_map["HR"], "hr-real@retail.example.com")
                        self.assertFalse(reloaded["usingResendOnboardingSender"])

                    # 5. Dashboard reflects recipientConfigured=True immediately before clicking Retry
                    dash = api_module.get_user_dashboard(authorization="Bearer mgr-token")
                    fb_item = next(e for e in dash["feedbackEntries"] if e["id"] == fb_id)
                    self.assertEqual(fb_item["emailNotification"]["status"], "failed")
                    self.assertTrue(fb_item["emailNotification"]["recipientConfigured"])
                    self.assertIsNone(fb_item["emailNotification"]["missingEnvVar"])

                    # 6. Retry sends real email to configured Store Ops address and prevents duplicates
                    retry_ok = api_module.retry_high_severity_email_notification(fb_id, authorization="Bearer mgr-token")
                    self.assertEqual(retry_ok["emailNotification"]["status"], "sent")
                    self.assertEqual(retry_ok["emailNotification"]["recipientEmail"], "ops-real@retail.example.com")
                    self.assertEqual(len(sent_calls), 1)

                    retry_dup = api_module.retry_high_severity_email_notification(fb_id, authorization="Bearer mgr-token")
                    self.assertTrue(retry_dup["emailNotification"]["duplicatePrevented"])
                    self.assertEqual(len(sent_calls), 1)

                    # 7. Create a second failed item (Supply Chain clear) -> test Prototype Test Mode + bulk retry-failed
                    with patch.object(api_module, "_resolve_authenticated_role", return_value=("manager", None)):
                        api_module.update_department_email_settings(
                            DepartmentEmailsUpdateRequest(
                                emails={"Supply Chain": ""},
                                test_mode=False,
                            ),
                            authorization="Bearer mgr-token",
                        )
                        second_fail = api_module.predict_single_feedback(
                            PredictRequest(
                                text="Agent: good afternoon saffron customer care sneha speaking Customer: ordered for the 5-7 pm slot delivery came the next morning also half the things on my list were out of stock Agent: may I have your registered mobile number Customer: my number is [PHONE] saffron market jayanagar third complaint this month and still nothing is fixed Agent: thank you for letting [inaudible] us know I have raised it with the concerned team",
                                channel="call_centre_ticket",
                                store_id="ST-BLR-01",
                            ),
                            authorization="Bearer mgr-token",
                        )
                        self.assertEqual(second_fail["emailNotification"]["status"], "failed")

                        # Enable test mode with single inbox & run bulk retry-failed
                        enabled_test = api_module.update_department_email_settings(
                            DepartmentEmailsUpdateRequest(
                                emails={},
                                test_mode=True,
                                alert_test_email="sandbox-demo@retail.example.com",
                            ),
                            authorization="Bearer mgr-token",
                        )
                        self.assertTrue(enabled_test["config"]["testMode"])
                        self.assertEqual(enabled_test["config"]["testEmail"], "sandbox-demo@retail.example.com")

                    bulk_res = api_module.retry_all_failed_email_notifications(authorization="Bearer mgr-token")
                    self.assertEqual(bulk_res["retried"], 1)
                    self.assertEqual(bulk_res["sent"], 1)
                    self.assertEqual(sent_calls[-1][0], "sandbox-demo@retail.example.com")
            finally:
                for k, old_v in snapshot.items():
                    if old_v is None:
                        os.environ.pop(k, None)
                    else:
                        os.environ[k] = old_v

    def test_16_dashboard_synthesizes_retry_for_untracked_high_severity_and_resend_id_check(self) -> None:
        # 1. Invalid Resend 200 payload missing "id" must be treated as failed
        class FakeResp:
            def __init__(self, body: bytes) -> None:
                self._body = body

            def read(self) -> bytes:
                return self._body

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(
                os.environ,
                {
                    "EMAIL_PROVIDER": "resend",
                    "EMAIL_FROM": "alerts@verified.example.com",
                    "RESEND_API_KEY": "re_dummy",
                },
                clear=False,
            ),
            patch("urllib.request.urlopen", return_value=FakeResp(b'{"ok":true}')),
        ):
            bad_res = send_email(
                recipient_email="ops@example.com",
                subject="Test",
                text_body="Body",
                html_body="<p>Body</p>",
            )
            self.assertFalse(bad_res.success)
            self.assertIn("missing email id", (bad_res.error or "").lower())

        # 2. Dashboard synthesizes retryable alert when email_notifications table lacks row
        raw_records = {
            "feedback_records": [
                {
                    "id": "fb-no-notif",
                    "user_id": "u-1",
                    "feedback_text": "Freezer is broken in ST-BLR-01",
                    "source": "staff_shift_note",
                    "store_id": "ST-BLR-01",
                    "region": "south",
                    "created_at": "2026-12-18T13:20:00+00:00",
                }
            ],
            "ml_predictions": [
                {
                    "id": "pred-no-notif",
                    "feedback_id": "fb-no-notif",
                    "issue_type": "IT10: Refrigeration / cold-chain failure",
                    "severity": "High",
                    "actionable": True,
                    "department": "Store Operations",
                    "confidence": 0.91,
                }
            ],
            "action_items": [],
            "email_notifications": [],
        }
        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(os.environ, {"DEPT_EMAIL_STORE_OPS": ""}, clear=False),
            patch.object(api_module, "verify_user_jwt", return_value={"id": "u-1", "email": "u@example.com"}),
            patch.object(api_module, "fetch_user_supabase_records", return_value=raw_records),
        ):
            dash = api_module.get_user_dashboard(authorization="Bearer tok")
            entry = dash["feedbackEntries"][0]
            self.assertIsNotNone(entry["emailNotification"])
            self.assertEqual(entry["emailNotification"]["status"], "failed")
            self.assertEqual(entry["emailNotification"]["missingEnvVar"], "DEPT_EMAIL_STORE_OPS")


if __name__ == "__main__":
    unittest.main()
