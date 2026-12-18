# PULSEIQ — Voice-of-Store Retail Intelligence Platform (Zenith 2K26 / RT-05)

PULSEIQ is a unified store-level retail intelligence system built for the **Zenith 2K26 Hackathon (RT-05: Turning Store Chatter Into Action)**. It ingests unstructured customer reviews, in-app feedback, call-centre transcripts, and employee store shift notes, analyses both sources through a shared 5-model Scikit-learn NLP pipeline, groups related customer and employee reports by **Canonical Store ID + Canonical Issue Category**, computes combined store-level priorities, persists records to **Supabase** with Role-Based / Row-Level Security, and dispatches verified High/Critical department email alerts through **Resend**.

---

## 1. Problem & Solution Overview

Retail operations teams receive thousands of disconnected signals across online reviews, mobile app comments, support logs, and internal staff notes. High-risk store failures (such as freezer breakdowns, allergen mislabelling, wet-floor slip hazards, or billing failures) are often buried across separate tools, reported with typos, synonyms, or Hinglish/Indian transliterated phrasing, and routed days or weeks too late.

**PULSEIQ solves this by:**
- Unifying **Customer Feedback** and **Employee Feedback** into a single store-level intelligence pipeline using exact canonical Store IDs (without guessing missing stores or merging different stores).
- Running both sources through the same 5 trained Scikit-learn models for issue classification, confidence calibration, semantic OOV matching, severity scoring, and actionability prediction—with manual-review fallback for ambiguous retail inputs and filtering for non-retail noise.
- Grouping related customer + employee reports under one store-level issue (`<STORE_ID>::<CANONICAL_ISSUE_ID>`) so repeated reports amplify combined priority without creating duplicate action tasks.
- Routing actionable escalations automatically to the responsible department (`Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, `HR`) with Resend email tracking and retry support.

---

## 2. Core Features

- **Public Customer Submission Portal (`/customer-feedback`) & Customer Login Mode**: Customers select from the authoritative shared store catalogue (`HYD-024`, `ST-*`, or custom Store ID) with optional star ratings. Submissions are analysed by the ML pipeline and persisted cleanly without requiring login once Supabase migration `005` is active (and safely queued via a backend store-sync bridge if anonymous RPC is not yet configured in the connected Supabase project).
- **Unified Employee Feedback Workspace**: Single internal workspace showing both **Customer** and **Employee** submissions with clear `Customer` / `Employee` source badges, store filters, region/category/severity/priority/date filters, original message retention, and a store-grouped view.
- **Shared 5-Model Scikit-learn NLP Pipeline**: Supports English, typos/SMS shorthand, synonyms, and Hinglish/transliterated expressions, with `UNCERTAIN: Needs Manual Review` fallback for ambiguous retail complaints and `NI03` non-retail filtering.
- **Combined Priority & Take Action Integration**: Calculates priority (`Low`, `Medium`, `High`, `Critical` with safety/policy floors so low-severity volume cannot outrank safety hazards) using severity, customer report counts, employee report counts, repetition, and recency. Take Action consolidates store-level issues and displays linked customer & employee supporting quotes.
- **Live Analytics & Regional Reporting**: Real-data views for **Overview**, **Problem Categories**, **Rising Problems**, **Store Reports** (weekly top-5 issues, affected stores, trends, downloadable markdown/text briefs), and **AI Performance**.
- **Department Email Alerts (Resend)**: Server-side delivery to configured `DEPT_EMAIL_*` recipients for High/Critical issues, persisted status tracking in `email_notifications`, duplicate-send prevention, missing-config diagnostics, and manual retry controls.

---

## 3. Project Architecture

```text
Zenith-2K26-main/
├── ml/                         # Core Python AI/ML, business rules & FastAPI backend
│   ├── features.py             # Text normalization (typos, Hinglish, harm signals) & TF-IDF feature builder
│   ├── train.py                # 5-fold CV training & calibration for all 5 Scikit-learn artifacts
│   ├── predict.py              # Hybrid LinearSVC + CalibratedClassifierCV + LSA semantic inference + guardrails
│   ├── detector.py             # Causal weekly emerging-incident detector & store ID recovery
│   ├── unification.py          # Canonical store matching, issue grouping & combined priority scoring
│   ├── insights.py             # Summary, regional brief & KPI builder (outputs/intelligence_summary.json)
│   ├── email_service.py        # Resend HTTP API client & department recipient configuration
│   ├── supabase_store.py       # Supabase REST + RPC persistence with RLS & fallback handling
│   └── api.py                  # FastAPI REST endpoints (/api/v1/predict, /overview, /dashboard, /stores, /notifications/*)
├── src/                        # React 19 + TypeScript + Tailwind frontend (Interface layer)
│   ├── components/             # Auth portals, public customer form, layouts, shared UI components
│   ├── pages/                  # Overview, Employee Feedback, Problem Categories, Rising Problems, Store Reports, Take Action, AI Performance, Settings
│   ├── services/               # supabaseDataService.ts & intelligenceService.ts (API + direct Supabase fallback)
│   ├── types/                  # Strict TypeScript domain contracts (src/types/intelligence.ts)
│   └── lib/                    # Supabase browser client initialization
├── supabase/migrations/        # Non-destructive PostgreSQL + RLS SQL migrations (001 through 005)
├── data/                       # RT-05 synthetic training data, taxonomy, store master & unseen_eval.csv
├── models/                     # Trained .joblib artifacts (5 Scikit-learn models)
├── outputs/                    # Generated cv_metrics.json, intelligence_summary.json, regional_briefs.md
└── tests/                      # Automated Python unittest suites (test_email_notifications.py, test_unified_store_intelligence.py)
```

---

## 4. The Five Saved Scikit-learn Models (`models/`)

1. **`issue_type_model.joblib`**: Multi-class `LinearSVC` (`C=0.5`, `class_weight="balanced"`) over word `(1,2)` + char-wb `(3,5)` TF-IDF features predicting 33 classes (`IT01`–`IT30` + `NI01`–`NI03`).
2. **`issue_calibrator.joblib`**: 5-fold sigmoid `CalibratedClassifierCV` over `LinearSVC` providing calibrated probability confidence scores for manual-review thresholding.
3. **`semantic_model.joblib`**: `TfidfVectorizer` + 128-component `TruncatedSVD` (LSA) + L2 `Normalizer` producing class centroids and a retail-domain centroid for synonym rescue and non-retail relevance checking.
4. **`severity_model.joblib`**: `LinearSVC` (`C=0.5`, `class_weight="balanced"`) over text TF-IDF + predicted issue context + `has_harm_signal` + taxonomy policy-severity floor enforcement (`low`, `medium`, `high`, `critical`).
5. **`actionable_model.joblib`**: `LinearSVC` (`C=0.5`, `class_weight="balanced"`) + non-issue (`NI01`–`NI03`) guardrail predicting binary actionability (`0` / `1`).

---

## 5. Installation & Running Locally

### Prerequisites
- **Node.js** >= 18 and **npm**
- **Python** >= 3.11 (tested on Python 3.14)

### 1. Environment Variables
Copy `.env.example` to `.env` and fill in your credentials (never commit `.env` or API keys):

```bash
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>

EMAIL_PROVIDER=resend
EMAIL_FROM=PulseIQ Alerts <onboarding@resend.dev>
RESEND_API_KEY=<your-resend-api-key>

DEPT_EMAIL_STORE_OPS=ops@example.com
DEPT_EMAIL_SUPPLY_CHAIN=supply@example.com
DEPT_EMAIL_MERCHANDISING=merch@example.com
DEPT_EMAIL_DIGITAL=digital@example.com
DEPT_EMAIL_HR=hr@example.com

EMAIL_TEST_MODE=false
ALERT_TEST_EMAIL=
```

> **Security**: `RESEND_API_KEY` and all email transport logic stay strictly on the FastAPI backend. Frontend environment variables contain only public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

### 2. Supabase Database Setup
Run the SQL migration files inside **Supabase Dashboard → SQL Editor → New Query** in exact numeric order:
1. `supabase/migrations/001_complete_pulseiq_schema.sql`
2. `supabase/migrations/002_email_notifications.sql`
3. `supabase/migrations/003_department_email_settings.sql`
4. `supabase/migrations/004_unified_store_intelligence.sql`
5. `supabase/migrations/005_shared_store_feedback_rls.sql`

### 3. Install Dependencies & Run Servers
```bash
# Install frontend packages
npm install

# Install backend Python dependencies
pip install fastapi uvicorn pydantic pandas numpy scikit-learn joblib

# Terminal 1: Start FastAPI ML & API backend (port 8000)
python -m uvicorn ml.api:app --host 127.0.0.1 --port 8000

# Terminal 2: Start Vite React dev server (port 3000, proxies /api -> 127.0.0.1:8000)
npm run dev
```

Open `http://localhost:3000/` in your browser.

---

## 6. Actual Evaluation Results & Automated Verification

### ML Holdout Evaluation (Strict 80/20 Stratified Split, 600 Unseen Rows)
| Model / Metric | Accuracy | Precision | Recall | F1-Score | Notes |
|---|---:|---:|---:|---:|---|
| **Issue Type (`issue_type_model.joblib`, 33 classes)** | 92.17% | 0.9277 (Macro) | 0.9079 (Macro) | 0.9129 (Macro) | Weighted-F1: 0.9212 |
| **Issue Calibrator (`issue_calibrator.joblib`)** | — | — | — | — | Mean prob: 0.7593 (correct) vs 0.3371 (wrong) |
| **Semantic LSA (`semantic_model.joblib`)** | 47.00% | — | — | 0.4650 (Macro) | Used for domain gating & OOV fallback |
| **Severity (`severity_model.joblib` + floor)** | 91.17% | 0.927 (Macro) | 0.834 (Macro) | 0.9107 (Weighted) | `critical` F1: 0.800 (sup=9), `high` 0.861, `medium` 0.882, `low` 0.943 |
| **Actionable (`actionable_model.joblib` + guardrail)** | 97.17% | 0.9615 | 0.9915 | 0.9763 (Binary) | Non-issue categories locked to `0` |
| **Department Routing (5 functions)** | 94.50% | — | — | 0.9466 (Macro) | Derived from Issue Type taxonomy |

- **5-Fold Cross-Validation (`python -m ml.train`, 3,069 rows)**: Combined classification score `0.9354` (Issue Macro-F1 `0.9227`, Severity Weighted-F1 `0.9231`, Actionable F1 `0.9733`).
- **Unseen Generalisation (`data/unseen_eval.csv`)**: **40/40 passed** across paraphrases, complex English, synonyms, typos, short messages, Hinglish, non-retail noise, and ambiguous inputs.
- **Automated Test Suite (`python -m unittest discover -s tests -v`)**: **24/24 passed** (`0` failures; mocks external Supabase & Resend HTTP transport).

## 7. Running Automated Tests & Model Training

```bash
# Run backend ML, store unification, API, and email notification tests
python -m unittest discover -s tests -v

# Run frontend TypeScript check (including strict unused check) and production build
npm run lint
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
npm run build

# Retrain all 5 Scikit-learn models & regenerate evaluation/intelligence summaries
python -m ml.train
python -m ml.insights

# Run official RT-05 competition evaluator on batch predictions
python -m ml.predict
python evaluate.py --submission submission/R5_predictions.csv --truth data/feedback_labels_train.csv --out score.json
```

---

## 8. Attribution, AI Assistance & Third-Party Notices

In accordance with hackathon originality and transparency guidelines:
- **Project Design & Team Contributions**: Retail RT-05 problem formulation, unified customer–employee store-level workflow (`HYD-024` / store catalog integration), combined priority logic, UI/UX customization, Supabase RLS architecture, and end-to-end product verification were designed and integrated by the project author/team (**Rakshita G / `rakshithag1311`**).
- **AI-Assisted Development**: Portions of the refactoring, ML pipeline tuning (`ml/features.py`, `ml/predict.py`, `ml/unification.py`), FastAPI endpoint wiring, React/TypeScript components, SQL migrations (`004`–`005`), and automated unit tests were developed with AI coding assistant support (Google Antigravity / Gemini), reviewed and tested against the repository test suite.
- **Third-Party Open-Source Libraries & Services**:
  - Frontend: **React** (`react`, `react-dom`), **Vite**, **TypeScript**, **Tailwind CSS** (`@tailwindcss/vite`), **Lucide React** icons, **Recharts**, **Three.js**, **Motion** (MIT / Apache-2.0 open-source licenses).
  - Backend / ML: **FastAPI**, **Uvicorn**, **Pydantic**, **Scikit-learn**, **pandas**, **NumPy**, **joblib** (MIT / BSD-3-Clause licenses).
  - Infrastructure / APIs: **Supabase** (`@supabase/supabase-js` & PostgreSQL RLS), **Resend** transactional email API.
- **Starter Dataset & Challenge Scaffold**: Synthetic retail dataset (`data/feedback.csv`, `data/feedback_labels_train.csv`, `data/issue_taxonomy.csv`, `data/store_master.csv`, `data/week_calendar.csv`) and `evaluate.py` originate from the **TalentAP Mega Hackathon 2026 — R5 Voice-of-Store Engine** challenge pack (`PACK_README.md`). No proprietary customer data is included.

---

## 9. Known Limitations & Future Improvements

- **Live Database SQL Execution**: Because only `VITE_SUPABASE_ANON_KEY` (no service-role or direct Postgres credentials) is configured in local `.env`, migrations `001`–`005` must be executed manually in the Supabase SQL Editor before live cross-account RLS and `submit_public_customer_feedback` RPC run natively in Supabase. When unapplied, the backend falls back to `ml/.public_customer_queue.local.json` and syncs into Supabase once an authenticated employee loads the workspace.
- **Low-Resource Categories & Multi-Label Splitting**: Categories with small labelled sample counts (`IT09`, `IT10`, `IT18`, `IT08`) still have lower recall than high-volume classes; multi-issue messages currently assign the dominant/highest-safety single primary category rather than emitting multiple taxonomy tags per record.
- **Email Test Mode Default**: Keep `EMAIL_TEST_MODE=false` when moving from prototype verification to production department recipients, and verify a custom sending domain in Resend when delivering outside the Resend onboarding sandbox.
