# PulseIQ — System Architecture, Folder Structure & Database Reference

This supporting guide contains the detailed technical reference for **PulseIQ (RT-05 Voice-of-Store Engine)**. For the beginner-friendly overview and setup guide, return to [README.md](../README.md).

---

## 1. Layered Code Architecture

PulseIQ is organized into four distinct layers so business rules and machine learning inference can be tested independently from UI components and database clients:

| Layer | Directory / Files | Responsibilities |
|---|---|---|
| **Interface Layer** | `src/pages/`, `src/components/`, `ml/api.py` | React 19 UI screens, customer submission portal, employee store workspace, Vite dev proxy (`/api` → `127.0.0.1:8000`), and FastAPI HTTP request/response validation. |
| **Core Business Logic** | `ml/unification.py`, `ml/features.py`, `ml/detector.py` | Store ID normalization (`HYD 024` → `HYD-024`), taxonomy boundaries (`IT10` vs. `IT11`), store+issue grouping (`<STORE_ID>::<ISSUE_ID>`), combined priority scoring, PII metadata stripping, and weekly emerging surge detection. |
| **Data & AI Integration** | `ml/predict.py`, `ml/train.py`, `ml/insights.py`, `ml/supabase_store.py`, `ml/email_service.py`, `src/services/` | Loads 5 Scikit-learn `.joblib` artifacts, writes/queries Supabase REST & RPC under RLS, buffers unauthenticated public feedback in a backend store-sync queue when needed (`ml/.public_customer_queue.local.json`), and sends Resend alerts. |
| **Automated Tests** | `tests/` | Unit and API integration suites covering customer–employee store matching, priority safety bounds, unknown/irrelevant gating, and Resend department notifications. |

---

## 2. Project Folder Structure

```text
Zenith-2K26-main/
├── docs/
│   ├── ARCHITECTURE_AND_DATABASE.md        # Technical architecture, folder layout & Supabase schema
│   └── ML_MODELS_AND_EVALUATION.md         # Complete 5-model ML pipeline & evaluation metrics
├── ml/
│   ├── api.py                              # FastAPI REST endpoints & unified dashboard aggregation
│   ├── features.py                         # Retail normalization (typos, Hinglish, harm signals) & TF-IDF prep
│   ├── train.py                            # 5-fold cross-validation training & calibration
│   ├── predict.py                          # Hybrid 5-model inference, confidence & safety guardrails
│   ├── unification.py                      # Canonical store matching, grouping & combined priority
│   ├── detector.py                         # Causal weekly surge detector & store code recovery
│   ├── insights.py                         # Summary generator (outputs/intelligence_summary.json & briefs)
│   ├── supabase_store.py                   # Role-aware Supabase REST & RPC adapter
│   └── email_service.py                    # Resend REST client & DEPT_EMAIL_* resolution
├── src/
│   ├── pages/
│   │   ├── OverviewPage.tsx                # Store KPIs, channel mix, department load & weekly trend
│   │   ├── EmployeeFeedbackPage.tsx        # Unified Customer + Employee store workspace & filters
│   │   ├── IssueExplorerPage.tsx           # Problem Categories & taxonomy explorer
│   │   ├── EmergingAlertsPage.tsx          # Rising Problems store surge detection
│   │   ├── RegionalReportsPage.tsx         # Weekly regional/store top-5 briefs & exports
│   │   ├── ActionCenterPage.tsx            # Consolidated Take Action tasks & alert retries
│   │   ├── PerformanceAccuracyPage.tsx     # AI evaluation benchmarks & live submission metrics
│   │   └── SettingsPage.tsx                # Department recipient configuration & notification checks
│   ├── components/
│   │   ├── auth/                           # EntryPortalPage, LoginPage (Email + Google OAuth), CustomerPublicFeedbackPage
│   │   ├── overview/                       # TestMLPredictionPanel & overview visuals
│   │   └── ui/                             # Badges, drawers, tooltips, notification badges
│   ├── services/
│   │   ├── supabaseDataService.ts          # Direct browser Supabase client fallback & store catalog fetch
│   │   └── intelligenceService.ts          # Backend API client, caching & React hooks
│   ├── types/intelligence.ts               # Shared TypeScript interfaces
│   └── lib/supabaseClient.ts               # Public Supabase JS client setup
├── supabase/migrations/
│   ├── 001_complete_pulseiq_schema.sql     # Core profile, feedback, predictions, action & reference tables
│   ├── 002_email_notifications.sql         # Email notification tracking table & RLS
│   ├── 003_department_email_settings.sql   # Manager-only department recipient settings table & RLS
│   ├── 004_unified_store_intelligence.sql  # Grouping columns, action_item_feedback_links & unified view
│   └── 005_shared_store_feedback_rls.sql   # Authoritative stores seed, is_internal_staff() & public RPC
├── data/                                   # RT-05 training, taxonomy, store master & unseen_eval.csv
├── models/                                 # Saved Scikit-learn .joblib artifacts (5 models)
├── outputs/                                # Generated cv_metrics.json, intelligence_summary.json & regional_briefs.md
├── tests/                                  # Python unittest suites (test_email_notifications.py, test_unified_store_intelligence.py)
├── evaluate.py                             # Official RT-05 hackathon evaluator script
├── package.json                            # Frontend dependencies & scripts
├── vite.config.ts                          # Vite configuration & /api proxy to FastAPI
├── .env.example                            # Environment variable names (never contains secrets)
└── README.md                               # Main project overview & beginner-friendly documentation
```

---

## 3. Supabase Database Schema & Migration Status

### Tables, Views & Functions (Migrations `001`–`005`)
| Object Name | Purpose & Relationships | Live DB Status (`ejxsuqzvabhhuvycicdk`) |
|---|---|---|
| `public.feedback_records` | Original customer & employee submissions (`id`, nullable `user_id`, `store_id`, `region`, `source`, `source_type`, `submitter_role`, `feedback_text`, `rating`, `canonical_issue_id`, `store_group_key`). | Base table exists (`HTTP 200`); `004`/`005` extensions pending migration. |
| `public.ml_predictions` | Model results linked by `feedback_id` → `feedback_records.id` (`issue_type`, `severity`, `actionable`, `department`, `confidence`, `priority`, `prediction_status`). | Base table exists (`HTTP 200`). |
| `public.action_items` | Action tasks linked to `prediction_id` → `ml_predictions.id`, plus `store_id`, `canonical_issue_id`, `store_group_key`, `combined_priority_score`, customer/employee counts, and `status`. | Base table exists (`HTTP 200`); `004` columns pending migration. |
| `public.stores` | Canonical store catalog (`store_id` PK, `store_name`, `city`, `region`, `is_active`), pre-seeded with `HYD-024` and `ST-*` stores. Readable by `anon` and `authenticated`. | Pending (`HTTP 404` — run `001` & `005`). |
| `public.departments` & `public.issue_taxonomy` | Department SLA reference (`Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, `HR`) and 33-class policy rules. | Pending (`HTTP 404` — run `001`). |
| `public.email_notifications` | Delivery tracking for Resend alerts (`feedback_id`, `assigned_department`, `recipient_email`, `status`, `attempts`, `error_message`, `provider_message_id`). | Pending (`HTTP 404` — run `002`). |
| `public.department_email_settings` | Per-manager custom department email overrides enforced by manager-only RLS. | Pending (`HTTP 404` — run `003`). |
| `public.action_item_feedback_links` | Link table connecting grouped `action_items` to all supporting customer & employee `feedback_records`. | Pending (`HTTP 404` — run `004`). |
| `public.unified_store_feedback_view` | `security_invoker = true` view combining feedback, ML predictions, action items, and email status. | Pending (`HTTP 404` — run `004`). |
| `public.is_internal_staff()` & `public.submit_public_customer_feedback(...)` | Allows authenticated staff (`employee`/`manager`) to query shared store feedback while keeping customers isolated (`user_id = auth.uid()`), and lets unauthenticated shoppers submit safely via `SECURITY DEFINER` RPC without `anon` `SELECT` access. | Pending (`HTTP 404` — run `005`). |

### How Fallback Persistence Works Until Migrations `001`–`005` Run
- **Authentication:** Supabase Email/Password sign-in, sign-up, password reset, and Google OAuth (`supabase.auth.signInWithOAuth({ provider: 'google' })`) work using public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Public Customer Store-Sync Queue:** When an unauthenticated customer submits on `/customer-feedback` and Supabase rejects direct `anon` RPC (`401`/`404`), `ml/api.py` stores the complete submission and ML prediction in `ml/.public_customer_queue.local.json` (git-ignored). When an authenticated employee opens the Employee Feedback workspace, the backend automatically syncs queued records into Supabase under the employee session and merges them with store records.
- **Email Alert Fallback:** When `email_notifications` is absent (`404`), notification status caches in backend memory during the server lifecycle (`_IN_MEMORY_EMAIL_NOTIFS`). All Resend secret keys remain strictly server-side inside `.env`.
