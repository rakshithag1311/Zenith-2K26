"""Comprehensive tests for unified store-level customer + employee intelligence."""
from __future__ import annotations

import os
import unittest
from pathlib import Path
from unittest import mock
from unittest.mock import patch

from ml import api as api_module
from ml import supabase_store
from ml.api import PredictRequest
from ml.email_service import EmailSendResult
from ml.unification import (
    compute_combined_priority,
    normalize_store_id,
    strip_customer_pii_metadata,
)


class InMemoryUnifiedStore:
    """In-memory mock of Supabase persistence with unified action_items logic."""

    def __init__(self) -> None:
        self.feedback_records = []
        self.ml_predictions = []
        self.action_items = []
        self.email_notifications = {}
        self.action_links = []
        self.seq = 0

    def handle_request_json(self, full_url, anon_key, access_token=None, method="GET", payload=None, extra_headers=None):
        if method == "POST" and "/rest/v1/feedback_records" in full_url:
            self.seq += 1
            row = {
                "id": f"fb-{self.seq}",
                "created_at": f"2026-12-18T12:{self.seq:02d}:00+00:00",
                **(payload or {}),
            }
            self.feedback_records.append(row)
            return [dict(row)]

        if method == "POST" and "/rest/v1/ml_predictions" in full_url:
            self.seq += 1
            row = {
                "id": f"pred-{self.seq}",
                "created_at": "2026-12-18T12:00:00+00:00",
                **(payload or {}),
            }
            self.ml_predictions.append(row)
            return [dict(row)]

        if method == "GET" and "/rest/v1/feedback_records" in full_url:
            return [dict(r) for r in reversed(self.feedback_records)]

        if method == "GET" and "/rest/v1/ml_predictions" in full_url:
            return [dict(p) for p in reversed(self.ml_predictions)]

        if method == "GET" and "/rest/v1/action_items" in full_url:
            return [dict(a) for a in reversed(self.action_items)]

        if method == "GET" and "/rest/v1/email_notifications" in full_url:
            return [dict(n) for n in self.email_notifications.values()]

        if method == "POST" and "/rest/v1/action_items" in full_url:
            self.seq += 1
            row = {
                "id": f"act-{self.seq}",
                "created_at": "2026-12-18T12:00:00+00:00",
                "updated_at": "2026-12-18T12:00:00+00:00",
                **(payload or {}),
            }
            self.action_items.append(row)
            return [dict(row)]

        if method == "PATCH" and "/rest/v1/action_items" in full_url:
            act_id = full_url.split("id=eq.", 1)[1].split("&", 1)[0]
            for a in self.action_items:
                if str(a["id"]) == act_id:
                    a.update(payload or {})
                    return [dict(a)]
            return []

        if method == "POST" and "/rest/v1/action_item_feedback_links" in full_url:
            self.action_links.append(dict(payload or {}))
            return []

        return []

    def fetch_records(self, access_token: str, user_id: str, auth_role: str | None = None):
        is_staff = str(auth_role or "").lower() in {"employee", "manager", "admin"}
        return {
            "feedback_records": list(self.feedback_records)
            if is_staff
            else [r for r in self.feedback_records if r.get("user_id") == user_id],
            "ml_predictions": list(self.ml_predictions),
            "action_items": list(self.action_items),
            "email_notifications": [
                n for n in self.email_notifications.values() if n.get("user_id") == user_id
            ],
        }


class UnifiedStoreIntelligenceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.store = InMemoryUnifiedStore()
        api_module._IN_MEMORY_EMAIL_NOTIFS.clear()
        self._local_cfg_patch = patch("ml.email_service._load_local_email_config", return_value={})
        self._local_cfg_patch.start()
        self.addCleanup(self._local_cfg_patch.stop)
        self.dept_env = {
            "DEPT_EMAIL_STORE_OPS": "ops@saffron.example.com",
            "DEPT_EMAIL_SUPPLY_CHAIN": "supply@saffron.example.com",
            "DEPT_EMAIL_MERCHANDISING": "merch@saffron.example.com",
            "DEPT_EMAIL_DIGITAL": "digital@saffron.example.com",
            "DEPT_EMAIL_HR": "hr@saffron.example.com",
            "EMAIL_TEST_MODE": "false",
            "ALERT_TEST_EMAIL": "",
        }

    def test_hyd_024_customer_and_employee_unification_and_store_isolation(self) -> None:
        sent_emails = []

        def fake_send_email(*, recipient_email, subject, text_body, html_body):
            sent_emails.append((recipient_email, subject))
            return EmailSendResult(success=True, provider="resend", message_id=f"msg-{len(sent_emails)}")

        with (
            patch("ml.email_service._load_env_file", return_value={}),
            patch.dict(os.environ, self.dept_env, clear=False),
            patch("ml.supabase_store.get_supabase_config", return_value=("https://example.supabase.co", "anon")),
            patch("ml.supabase_store._request_json", side_effect=self.store.handle_request_json),
            patch.object(api_module, "verify_user_jwt", return_value={"id": "user-unified", "email": "emp@saffron.example.com"}),
            patch.object(api_module, "upsert_profile", return_value={"id": "user-unified"}),
            patch.object(api_module, "fetch_email_notification_by_feedback_id", return_value=None),
            patch.object(api_module, "upsert_email_notification", return_value=None),
            patch.object(api_module, "send_email", side_effect=fake_send_email),
        ):
            # 1. Customer online review for HYD-024
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("customer", None)):
                res_cust1 = api_module.predict_single_feedback(
                    PredictRequest(
                        text="The freezer is not working and ice cream is melting.",
                        channel="online_review",
                        store_id="HYD-024",
                    ),
                    authorization="Bearer cust-token",
                )
            self.assertTrue(res_cust1["customer_safe"])
            self.assertTrue(res_cust1["savedToSupabase"])
            self.assertEqual(res_cust1["resolved_store_id"], "HYD-024")
            self.assertTrue(res_cust1["emailRouted"])

            # 2. Employee shift note for HYD-024 on the same freezer issue
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("employee", None)):
                res_emp = api_module.predict_single_feedback(
                    PredictRequest(
                        text="The freezer has stopped working since morning.",
                        channel="staff_shift_note",
                        store_id="HYD-024",
                    ),
                    authorization="Bearer emp-token",
                )
            self.assertFalse(res_emp["customer_safe"])
            self.assertEqual(res_emp["department"], "Store Operations")
            self.assertEqual(res_emp["resolved_store_id"], "HYD-024")
            self.assertEqual(res_emp["canonical_issue_id"], "IT10")
            self.assertEqual(res_emp["store_group_key"], "HYD-024::IT10")

            # 3. Second customer report (in_app) for HYD-024 on frozen products spoiling
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("customer", None)):
                res_cust2 = api_module.predict_single_feedback(
                    PredictRequest(
                        text="Frozen products are getting spoiled.",
                        channel="in_app",
                        store_id="HYD-024",
                    ),
                    authorization="Bearer cust-token",
                )
            self.assertTrue(res_cust2["savedToSupabase"])

            # 4. Different store (BLR-01) report must NOT be mixed into HYD-024
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("customer", None)):
                api_module.predict_single_feedback(
                    PredictRequest(
                        text="The freezer is not working and ice cream is melting.",
                        channel="online_review",
                        store_id="ST-BLR-01",
                    ),
                    authorization="Bearer cust-token",
                )

            # 5. Missing store_id must NEVER be guessed
            with patch.object(api_module, "_resolve_authenticated_role", return_value=("customer", None)):
                res_nostore = api_module.predict_single_feedback(
                    PredictRequest(
                        text="Milk packet quality was not fresh today.",
                        channel="online_review",
                    ),
                    authorization="Bearer cust-token",
                )
            self.assertIsNone(res_nostore["resolved_store_id"])
            self.assertTrue(res_nostore["store_identification_required"])

            # Verify dashboard and overview unify HYD-024 cleanly without duplicate action tasks
            with patch.object(api_module, "fetch_user_supabase_records", side_effect=self.store.fetch_records):
                dash = api_module.get_user_dashboard(authorization="Bearer emp-token")
                overview = api_module.get_user_overview(region="all", dateRange="30d", authorization="Bearer emp-token")

        # All 5 original feedback records remain accessible
        self.assertEqual(len(dash["feedbackEntries"]), 5)
        hyd_entries = [e for e in dash["feedbackEntries"] if e["storeId"] == "HYD-024"]
        self.assertEqual(len(hyd_entries), 3)
        self.assertEqual({e["sourceLabel"] for e in hyd_entries}, {"Customer", "Employee"})
        self.assertEqual({e["storeGroupKey"] for e in hyd_entries}, {"HYD-024::IT10"})

        # Missing store entry is explicitly marked for store identification, never guessed
        unspecified = [e for e in dash["feedbackEntries"] if not e["storeId"]]
        self.assertEqual(len(unspecified), 1)
        self.assertTrue(unspecified[0]["storeIdentificationRequired"])
        self.assertEqual(unspecified[0]["storeName"], "Store Unspecified")

        # Take Action prevents duplicate action tasks for the grouped HYD-024 problem
        hyd_actions = [a for a in dash["actionItems"] if a["storeId"] == "HYD-024"]
        self.assertEqual(len(hyd_actions), 1)
        hyd_action = hyd_actions[0]
        self.assertEqual(hyd_action["customerReportCount"], 2)
        self.assertEqual(hyd_action["employeeReportCount"], 1)
        self.assertEqual(hyd_action["evidenceCount"], 3)
        self.assertEqual(hyd_action["department"], "Store Operations")
        self.assertEqual(
            [sf["sourceLabel"] for sf in hyd_action["supportingFeedback"]].count("Customer"), 2
        )
        self.assertEqual(
            [sf["sourceLabel"] for sf in hyd_action["supportingFeedback"]].count("Employee"), 1
        )
        # ST-BLR-01 stays strictly separate from HYD-024
        blr_actions = [a for a in dash["actionItems"] if a["storeId"] == "ST-BLR-01"]
        self.assertEqual(len(blr_actions), 1)
        self.assertEqual(blr_actions[0]["customerReportCount"], 1)
        self.assertEqual(blr_actions[0]["employeeReportCount"], 0)
        self.assertGreater(hyd_action["combinedPriorityScore"], blr_actions[0]["combinedPriorityScore"])

        # Problem Categories & Rising Problems reflect combined data
        it10_cat = next(c for c in dash["issueCategories"] if c["id"] == "IT10")
        self.assertEqual(it10_cat["customerReports"], 3)
        self.assertEqual(it10_cat["employeeReports"], 1)
        self.assertEqual(it10_cat["uniqueStoreIncidents"], 2)

        hyd_emg = [a for a in dash["emergingAlerts"] if a["storeId"] == "HYD-024"]
        self.assertEqual(len(hyd_emg), 1)
        self.assertEqual(hyd_emg[0]["customerReportCount"], 2)
        self.assertEqual(hyd_emg[0]["employeeReportCount"], 1)

        # Overview avoids double-counting grouped duplicate complaints for HYD-024 (3 HYD-024 + 1 BLR-01 + 1 no-store = 3 unique issues)
        self.assertEqual(overview["totalFeedback"], 5)
        self.assertEqual(overview["customerFeedbackCount"], 4)
        self.assertEqual(overview["employeeFeedbackCount"], 1)
        self.assertEqual(overview["rawIssueReports"], 5)
        self.assertEqual(overview["issuesDetected"], 3)

        # High-severity email notifications routed to Store Operations
        self.assertTrue(all(rec == "ops@saffron.example.com" for rec, _ in sent_emails))

    def test_combined_priority_safety_bounds_cannot_be_outranked_by_low_volume(self) -> None:
        # 50 low-severity complaints about parking (IT13)
        low_rows = [
            {"severity": "Low", "submitterRole": "customer", "source": "online_review"}
            for _ in range(45)
        ] + [
            {"severity": "Low", "submitterRole": "employee", "source": "staff_shift_note"}
            for _ in range(5)
        ]
        low_prio = compute_combined_priority(low_rows, canonical_code="IT13")

        # 1 critical safety hazard (IT08)
        safety_rows = [{"severity": "Critical", "submitterRole": "customer", "source": "in_app"}]
        safety_prio = compute_combined_priority(safety_rows, canonical_code="IT08")

        # 1 high safety/cold-chain issue (IT10)
        high_safety_rows = [{"severity": "High", "submitterRole": "employee", "source": "staff_shift_note"}]
        high_safety_prio = compute_combined_priority(high_safety_rows, canonical_code="IT10")

        self.assertLess(low_prio["combinedPriorityScore"], high_safety_prio["combinedPriorityScore"])
        self.assertLess(high_safety_prio["combinedPriorityScore"], safety_prio["combinedPriorityScore"])
        self.assertEqual(safety_prio["combinedPriority"], "Critical")
        self.assertEqual(high_safety_prio["combinedPriority"], "High")

    def test_store_id_normalization_and_pii_stripping(self) -> None:
        self.assertEqual(normalize_store_id("hyd-024"), "HYD-024")
        self.assertEqual(normalize_store_id("hyd 024"), "HYD-024")
        self.assertEqual(normalize_store_id("st blr 01"), "ST-BLR-01")
        self.assertEqual(normalize_store_id("UNASSIGNED"), "")
        self.assertEqual(normalize_store_id("STORE"), "")
        self.assertEqual(normalize_store_id(None), "")

        clean = strip_customer_pii_metadata(
            {"email": "secret@example.com", "phone": "9999999999", "rating": 2, "channel_tag": "app"}
        )
        self.assertNotIn("email", clean)
        self.assertNotIn("phone", clean)
        self.assertEqual(clean["rating"], 2)

    def test_customer_ingestion_channels_and_uncertain_manual_review_preserved(self) -> None:
        # Public / unauthenticated customer submission across online_review, in_app, call_centre_ticket, imported
        for ch, imported, expected_role in [
            ("online_review", False, "unknown"),
            ("in_app", False, "unknown"),
            ("call_centre_ticket", True, "imported"),
        ]:
            res = api_module.predict_single_feedback(
                PredictRequest(
                    text="Milk is out of stock at HYD-024.",
                    channel=ch,
                    is_imported=imported,
                    store_id="HYD-024",
                    save_to_supabase=False,
                ),
                authorization=None,
            )
            self.assertEqual(res["outcome_status"], "recognised")
            self.assertEqual(res["department"], "Supply Chain")
            self.assertEqual(res["submitter_role"], expected_role)
            self.assertEqual(res["source_group"], "customer")
            self.assertEqual(res["source_label"], "Customer")

        # Uncertain retail feedback retains Manual Review behaviour
        unc = api_module.predict_single_feedback(
            PredictRequest(
                text="light issues",
                channel="staff_shift_note",
                store_id="HYD-024",
                save_to_supabase=False,
            ),
            authorization=None,
        )
        self.assertIn(unc["outcome_status"], {"new_retail_review", "uncertain"})
        self.assertEqual(unc["department"], "Needs Manual Review")

    def test_customer_feedback_dashboard_removed_from_frontend_navigation(self) -> None:
        root = Path(__file__).resolve().parents[1]
        sidebar_src = (root / "src" / "components" / "layout" / "Sidebar.tsx").read_text(encoding="utf-8")
        app_src = (root / "src" / "App.tsx").read_text(encoding="utf-8")
        types_src = (root / "src" / "types" / "intelligence.ts").read_text(encoding="utf-8")
        emp_src = (root / "src" / "pages" / "EmployeeFeedbackPage.tsx").read_text(encoding="utf-8")
        act_src = (root / "src" / "pages" / "ActionCenterPage.tsx").read_text(encoding="utf-8")

        self.assertFalse((root / "src" / "pages" / "FeedbackIntelligencePage.tsx").exists())
        self.assertNotIn("Customer Feedback", sidebar_src)
        self.assertNotIn("'feedback'", types_src)
        self.assertNotIn("FeedbackIntelligencePage", app_src)
        self.assertIn("Customer Feedback", emp_src)
        self.assertIn("Employee Feedback", emp_src)
        self.assertIn("Combined Priority", act_src)
        self.assertIn("Customer Reports", act_src)
        self.assertIn("Employee Reports", act_src)

    def test_employee_role_fetches_shared_store_records_while_customer_stays_isolated(self) -> None:
        from ml import supabase_store

        seen_urls: list[str] = []

        def fake_req(full_url: str, anon_key: str, access_token=None, method="GET", payload=None, extra_headers=None):
            seen_urls.append(full_url)
            return []

        with mock.patch.object(supabase_store, "get_supabase_config", return_value=("https://example.supabase.co", "anon")), \
             mock.patch.object(supabase_store, "_request_json", side_effect=fake_req):
            supabase_store.fetch_user_supabase_records("emp-token", "emp-uid-1", auth_role="employee")
            supabase_store.fetch_user_supabase_records("cust-token", "cust-uid-1", auth_role="customer")

        self.assertEqual(len(seen_urls), 2)
        self.assertNotIn("user_id=eq.", seen_urls[0])
        self.assertIn("user_id=eq.cust-uid-1", seen_urls[1])

    def test_canonical_stores_endpoint_and_public_customer_anonymous_save(self) -> None:
        with mock.patch.object(api_module, "fetch_stores_catalog", return_value=[]):
            stores_res = api_module.get_canonical_stores(authorization=None)
        store_ids = {s["store_id"] for s in stores_res["stores"]}
        self.assertIn("HYD-024", store_ids)
        self.assertIn("ST-BLR-01", store_ids)

        captured: dict = {}

        def fake_save(**kwargs):
            captured.update(kwargs)
            return {
                "feedback_record": {"id": "fb-anon-1", "created_at": "2026-12-18T12:00:00Z"},
                "ml_prediction": {"id": "pred-anon-1"},
                "action_item": {"id": "act-anon-1"},
            }

        with mock.patch.object(api_module, "save_feedback_prediction_and_action", side_effect=fake_save):
            res = api_module.predict_single_feedback(
                PredictRequest(
                    text="The freezer is not working and ice cream is melting.",
                    channel="in_app",
                    source_type="in_app",
                    store_id="HYD-024",
                    save_to_supabase=True,
                ),
                authorization=None,
            )

        self.assertTrue(res["savedToSupabase"])
        self.assertEqual(res["resolved_store_id"], "HYD-024")
        self.assertIsNone(captured.get("user_id"))
        self.assertIsNone(captured.get("access_token"))
        self.assertEqual(captured.get("submitter_role"), "customer")

    def test_different_issue_same_store_and_same_issue_other_store_stay_separate(self) -> None:
        raw_records = {
            "feedback_records": [
                {
                    "id": "fb-cust-freezer",
                    "store_id": "HYD-024",
                    "region": "South",
                    "source": "in_app",
                    "source_type": "in_app",
                    "submitter_role": "customer",
                    "feedback_text": "The freezer is not working and ice cream is melting.",
                    "created_at": "2026-12-18T10:00:00+00:00",
                },
                {
                    "id": "fb-emp-stock",
                    "store_id": "HYD-024",
                    "region": "South",
                    "source": "staff_shift_note",
                    "source_type": "staff_shift_note",
                    "submitter_role": "employee",
                    "feedback_text": "Milk cartons are completely out of stock on shelf.",
                    "created_at": "2026-12-18T10:15:00+00:00",
                },
                {
                    "id": "fb-cust-other-store",
                    "store_id": "ST-BLR-01",
                    "region": "South",
                    "source": "in_app",
                    "source_type": "in_app",
                    "submitter_role": "customer",
                    "feedback_text": "Freezer is not cooling at Bengaluru store.",
                    "created_at": "2026-12-18T10:30:00+00:00",
                },
            ],
            "ml_predictions": [
                {
                    "id": "p-1",
                    "feedback_id": "fb-cust-freezer",
                    "issue_type": "IT10: Cold chain / freezer failure",
                    "severity": "High",
                    "actionable": 1,
                    "department": "Store Operations",
                    "confidence": 0.92,
                },
                {
                    "id": "p-2",
                    "feedback_id": "fb-emp-stock",
                    "issue_type": "IT14: Stockout / empty shelf",
                    "severity": "Medium",
                    "actionable": 1,
                    "department": "Supply Chain",
                    "confidence": 0.91,
                },
                {
                    "id": "p-3",
                    "feedback_id": "fb-cust-other-store",
                    "issue_type": "IT10: Cold chain / freezer failure",
                    "severity": "High",
                    "actionable": 1,
                    "department": "Store Operations",
                    "confidence": 0.93,
                },
            ],
            "action_items": [
                {
                    "id": "a-1",
                    "prediction_id": "p-1",
                    "assigned_department": "Store Operations",
                    "status": "Open",
                    "created_at": "2026-12-18T10:00:00+00:00",
                },
                {
                    "id": "a-2",
                    "prediction_id": "p-2",
                    "assigned_department": "Supply Chain",
                    "status": "Open",
                    "created_at": "2026-12-18T10:15:00+00:00",
                },
                {
                    "id": "a-3",
                    "prediction_id": "p-3",
                    "assigned_department": "Store Operations",
                    "status": "Open",
                    "created_at": "2026-12-18T10:30:00+00:00",
                },
            ],
            "email_notifications": [],
        }

        with mock.patch.object(api_module, "verify_user_jwt", return_value={"id": "emp-uid", "app_metadata": {"role": "employee"}}), \
             mock.patch.object(api_module, "fetch_user_supabase_records", return_value=raw_records):
            dash = api_module.get_user_dashboard(authorization="Bearer emp-token")

        self.assertEqual(len(dash["actionItems"]), 3)
        group_keys = {a["storeGroupKey"] for a in dash["actionItems"]}
        self.assertEqual(group_keys, {"HYD-024::IT10", "HYD-024::IT14", "ST-BLR-01::IT10"})

    def test_prediction_failure_still_preserves_submitted_feedback(self) -> None:
        captured: dict = {}

        def fake_save(**kwargs):
            captured.update(kwargs)
            return {
                "feedback_record": {"id": "fb-fail-1", "created_at": "2026-12-18T12:00:00Z"},
                "ml_prediction": {"id": "pred-fail-1"},
                "action_item": None,
            }

        with mock.patch.object(api_module, "predict_single_with_confidence", side_effect=RuntimeError("Model timeout")), \
             mock.patch.object(api_module, "save_feedback_prediction_and_action", side_effect=fake_save):
            res = api_module.predict_single_feedback(
                PredictRequest(
                    text="The freezer is not working at HYD-024.",
                    channel="in_app",
                    source_type="in_app",
                    store_id="HYD-024",
                    save_to_supabase=True,
                ),
                authorization=None,
            )

        self.assertEqual(res["outcome_status"], "prediction_failed")
        self.assertTrue(res["savedToSupabase"])
        self.assertEqual(res["predictionError"], "Model timeout")
        self.assertEqual(captured.get("prediction_status"), "failed")
        self.assertEqual(captured.get("feedback_status"), "Needs Review")
        self.assertEqual(captured.get("store_id"), "HYD-024")

    def test_real_world_ml_robustness_and_edge_cases(self) -> None:
        from fastapi import HTTPException
        from ml.insights import DEPT_TO_UI
        from ml.predict import predict_single_with_confidence
        import pandas as pd

        root = Path(__file__).resolve().parents[1]
        stores_df = pd.read_csv(root / "data" / "store_master.csv", dtype=str)
        tax_df = pd.read_csv(root / "data" / "issue_taxonomy.csv", dtype=str)
        unseen_df = pd.read_csv(root / "data" / "unseen_eval.csv", dtype=str)

        # 1. All 40 cases in data/unseen_eval.csv must pass end-to-end
        for row in unseen_df.itertuples(index=False):
            rdf = pd.DataFrame([
                {
                    "feedback_id": row.eval_id,
                    "channel": "online_review",
                    "created_at": "2026-10-01T10:00:00",
                    "store_id": "HYD-024",
                    "rating": 2,
                    "text": row.text,
                }
            ])
            res = predict_single_with_confidence(rdf, stores_df, tax_df, root / "models")
            if res["outcome_status"] == "irrelevant":
                dept = "None (not actionable)"
            elif res["is_low_confidence"] or res["issue_type_id"] == "UNCERTAIN":
                dept = "Needs Manual Review"
            else:
                owner = tax_df[tax_df["issue_type_id"] == res["issue_type_id"]].iloc[0]["owner_function"]
                dept = DEPT_TO_UI.get(owner, owner)
            self.assertEqual(res["outcome_status"], row.expected_outcome, f"Failed {row.eval_id}: {row.text}")
            self.assertEqual(res["issue_type_id"], row.expected_issue_type_id, f"Failed {row.eval_id}: {row.text}")
            self.assertEqual(dept, row.expected_department, f"Failed {row.eval_id}: {row.text}")

        # 2. Praise, Hinglish AC vs freezer boundary, and ambiguous complaints
        praise = api_module.predict_single_feedback(
            PredictRequest(
                text="Great store atmosphere and super friendly billing staff!",
                channel="online_review",
                store_id="HYD-024",
                save_to_supabase=False,
            ),
            authorization=None,
        )
        self.assertEqual(praise["issue_type_id"], "NI01")
        self.assertEqual(praise["actionable"], 0)

        hinglish_ac = api_module.predict_single_feedback(
            PredictRequest(
                text="store me ac bilkul thanda nahi kar raha hai",
                channel="staff_shift_note",
                store_id="HYD-024",
                save_to_supabase=False,
            ),
            authorization=None,
        )
        self.assertEqual(hinglish_ac["issue_type_id"], "IT11")
        self.assertEqual(hinglish_ac["department"], "Store Operations")

        unmatched = api_module.predict_single_feedback(
            PredictRequest(
                text="The kids ball pit slide in the mall lobby is cracked",
                channel="online_review",
                store_id="HYD-024",
                save_to_supabase=False,
            ),
            authorization=None,
        )
        self.assertEqual(unmatched["outcome_status"], "new_retail_review")
        self.assertEqual(unmatched["department"], "Needs Manual Review")
        self.assertIn("flagged for further review", unmatched["outcome_message"])

        # 3. Empty/whitespace input rejection (422) and rapid duplicate dedup in queue
        with self.assertRaises(HTTPException) as ctx:
            api_module.predict_single_feedback(
                PredictRequest(text="   ", channel="in_app", save_to_supabase=False),
                authorization=None,
            )
        self.assertEqual(ctx.exception.status_code, 422)

        with mock.patch.object(api_module, "_read_public_queue", return_value=[]), \
             mock.patch.object(api_module, "_write_public_queue") as mock_write:
            q1 = api_module._enqueue_public_customer_feedback({"feedback_text": "Shelf empty", "store_id": "HYD-024"})
            with mock.patch.object(
                api_module,
                "_read_public_queue",
                return_value=[{"queue_id": q1, "feedback_text": "Shelf empty", "store_id": "HYD-024", "created_at": "2099-01-01T00:00:00+00:00"}],
            ):
                q2 = api_module._enqueue_public_customer_feedback({"feedback_text": "  shelf   empty ", "store_id": "hyd-024"})
            self.assertEqual(q1, q2)
            self.assertEqual(mock_write.call_count, 1)


if __name__ == "__main__":
    unittest.main()
