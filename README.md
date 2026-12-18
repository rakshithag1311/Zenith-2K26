# PulseIQ — Turning Store Chatter Into Action: The Voice-of-Store Engine

**Hackathon:** Zenith 2K26 · **Problem Statement:** RT-05 Retail (R5) · **Client Context:** Saffron Retail Group

PulseIQ is an AI/ML-powered store-level retail intelligence platform that converts scattered customer feedback and internal employee shift notes into grouped operational problems, combined priorities, and department-routed action items. Built with React, TypeScript, FastAPI, Scikit-learn, Supabase, and Resend, PulseIQ connects what shoppers experience on the sales floor with what store staff see behind the scenes.

---

## 1. Project Title and Introduction

**PulseIQ (Voice-of-Store Engine)** is a unified store operations and feedback intelligence application designed for multi-store retail chains such as **Saffron Retail Group** (60 stores across South, West, North, East, and Central regions, plus web and mobile commerce).

Instead of keeping customer complaints in one inbox and staff shift notes in another, PulseIQ brings both streams into **one shared store-level workspace**. Every valid feedback record is analysed by five Scikit-learn machine learning models, matched strictly by canonical Store ID, grouped with related reports of the same store problem, scored for combined priority, and routed to the accountable department.

---

## 2. Problem Statement

Retail chains generate huge volumes of daily feedback across online reviews, in-app ratings, call-centre transcripts, and employee floor notes. Important store failures are frequently missed or delayed because of four core challenges:

- **Disconnected Feedback Channels:** Customer complaints and employee shift notes live in separate tools, preventing store and regional teams from seeing that both groups are reporting the same breakdown.
- **Noisy, Multilingual & Unstructured Text:** Feedback arrives with spelling mistakes, short SMS phrasing, synonyms, and code-mixed Hinglish or Indian transliterated expressions (for example, `"frezer not wrking"` or `"doodh out of stock"`).
- **Duplicate Noise vs. Quiet Escalations:** Repeated complaints for the same issue inflate task queues if treated separately, while early spikes at a single store stay hidden inside chain-wide averages until they become national issues.
- **Unclear Routing & Manual Triage:** Misrouted alerts or missing safety escalation rules slow down response on critical hazards such as freezer breakdowns, allergen mislabelling, hygiene lapses, and wet-floor slip risks.

---

## 3. Our Approach

PulseIQ solves this with four practical design principles:

1. **One Shared Store-Level Workspace:** Customer feedback (from public/in-app forms and imported channels) and employee operational notes are stored in the same relational schema and connected by a canonical `store_id` (such as `HYD-024` or `ST-BLR-01`) without ever guessing missing stores.
2. **Traditional ML + Domain Guardrails (Not Heavy Black-Box Guessing):** Five lightweight, fast Scikit-learn models (`LinearSVC`, `CalibratedClassifierCV`, and `TruncatedSVD` LSA) classify 33 retail categories (`IT01`–`IT30` and `NI01`–`NI03`), calibrate probabilities, enforce taxonomy safety floors, and safely flag unfamiliar retail complaints for human review.
3. **Store + Issue Grouping (`Store ID + Canonical Issue ID`):** Related customer and employee messages at the same store are grouped together without deleting the original messages. Combined priority weighs severity, customer count, employee count, repetition, recency, and safety bounds so low-severity volume cannot outrank a critical safety hazard.
4. **Honest Persistence, Fallbacks & Auditability:** Database writes, ML review flags, and Resend email alerts never show fake success states when a backend service or configuration is unavailable.

---

## 4. How PulseIQ Works

1. **Submission:**
   - **Customers** submit reviews/ratings via the public Customer Feedback page (`/customer-feedback`) or customer sign-in mode using the shared store catalogue.
   - **Employees** submit shift notes, stock alerts, equipment breakdowns, or imported external feedback directly from the **Employee Feedback** workspace.
2. **Text Cleaning & Feature Extraction (`ml/features.py`):**
   - Retail typos, synonyms, Hinglish phrases, locality mentions, store IDs, and medical/harm keywords are extracted and converted into word/character TF-IDF and structured numeric features.
3. **Shared 5-Model Inference (`ml/predict.py`):**
   - All five `.joblib` models score the feedback for retail relevance, issue category (`IT01`–`IT30` / `NI01`–`NI03` / `UNCERTAIN`), calibrated confidence, severity (`Low`, `Medium`, `High`, `Critical`), and actionability (`0` or `1`).
4. **Store Matching, Grouping & Priority (`ml/unification.py`):**
   - Explicit store codes are normalized (for example `hyd 024` → `HYD-024`). Cold-chain equipment boundaries (`IT10` vs. `IT11`) are enforced, and records sharing the same `store_id` and `canonical_issue_id` receive a `store_group_key` (for example `HYD-024::IT10`).
5. **Database Storage, Routing & Alerts (`ml/supabase_store.py`, `ml/api.py`, `ml/email_service.py`):**
   - Records persist in `feedback_records`, `ml_predictions`, and consolidated `action_items` linked via `action_item_feedback_links`.
   - Actionable High/Critical issues route to `Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, or `HR` and trigger Resend email alerts with status tracking and retry controls.
6. **Live Workspace Analytics:**
   - **Overview**, **Employee Feedback**, **Problem Categories**, **Rising Problems**, **Store Reports**, **Take Action**, and **AI Performance** update directly from stored database records.

---

## 5. Key Features

- **Unified Customer + Employee Workspace (`src/pages/EmployeeFeedbackPage.tsx`):** Displays all customer and employee reports side by side with clear `Customer` / `Employee` labels, filters (Source, Store, Region, Issue Category, Severity, Combined Priority, Date, Search), summary KPI cards, an **All Messages** stream, and a **Grouped By Store** view.
- **Public Customer Submission Flow (`src/components/auth/CustomerPublicFeedbackPage.tsx`):** Dedicated customer entry point sharing the exact same canonical store list (`GET /api/v1/stores`) and star ratings without exposing internal employee workspaces.
- **Combined Priority & Consolidated Take Action (`src/pages/ActionCenterPage.tsx`):** Prevents duplicate action tasks for the same store problem while showing customer count, employee count, combined priority score, supporting evidence quotes, status workflow (`Open`, `In Progress`, `Resolved`, `Rejected`), and failed-alert retry buttons.
- **Rising Problems Detector (`ml/detector.py`, `src/pages/EmergingAlertsPage.tsx`):** Detects emerging week-over-week store/issue surges using historical records without leaking future data.
- **Regional & Store Reports (`src/pages/RegionalReportsPage.tsx`):** Summarizes top 5 issues, severity mix, affected stores, weekly trends, supporting evidence quotes, and downloadable brief exports per region and store.
- **Problem Categories Explorer (`src/pages/IssueExplorerPage.tsx`):** Tracks volume, weekly trends, affected store counts, actionability, and category-level customer vs. employee evidence across the 30-category retail taxonomy.
- **AI Performance Benchmark View (`src/pages/PerformanceAccuracyPage.tsx`):** Displays live user submission counts alongside 5-fold cross-validation metrics, per-department precision/recall/F1, and the severity confusion matrix.
- **Resend Email Alert Routing & Settings (`ml/email_service.py`, `src/pages/SettingsPage.tsx`):** Configures per-department recipients (`DEPT_EMAIL_*`), tracks delivery status in `email_notifications`, prevents duplicate sends, reports missing configuration accurately, and supports manual retries.

---

## 6. Testing & Validation

Testing was performed during PulseIQ development to verify core system functionality across feedback submission, machine learning analysis, routing, dashboards, persistence, and notifications.

| Test Scenario | What Was Checked | Current Outcome |
|---|---|---|
| Customer Feedback | Public & in-app customer submission and ML analysis | Verified in API endpoints & automated tests; live DB direct RPC pending migration `005` |
| Employee Feedback | Employee shift-note submission and analysis | Verified in backend API, workspace flow & automated tests |
| Issue Classification | Identifying retail problems across 33 categories and unseen wording | Passed across `data/unseen_eval.csv` and holdout validation |
| Severity Detection | Identifying High and Critical safety/operational issues | Passed with policy severity floor enforcement in automated & live ML checks |
| Department Routing | Assigning issues to the responsible department (`Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, `HR`) | Verified across all 5 departments via ML inference & mocked email routing tests |
| Database Testing | Saving feedback, predictions, action items, and RLS enforcement in Supabase | Verified with local backend store & mocked DB unit tests; live Supabase migrations `001`–`005` pending execution |
| Unknown Feedback | Handling unfamiliar or ambiguous retail-related complaints without fabricating categories | Verified fallback message (`Needs Manual Review`) on running API & automated tests |
| Dashboard Testing | Displaying combined feedback counts, Problem Categories, Rising Problems, and Store Reports | Verified TypeScript checks, production build, and API payload aggregation |
| Email Notification | Resend delivery behavior, missing recipient handling, duplicate suppression, and retry support | Verified with mocked Resend HTTP transport; live production domain delivery pending `EMAIL_TEST_MODE=false` |

### Testing Observations Discovered During Development
- ML classification, severity identification, department assignment, and database saving logic worked consistently across tested API and automated scenarios.
- Department email delivery encountered missing recipient configuration for `Store Operations` during test scenarios, confirming that alerts fail safely with a clear error rather than falsely claiming delivery.
- Staff shift-note submissions without a specified store token showed an `UNASSIGNED` status during development and were updated to require explicit store identification (`Store Identification Required`) and consistent verification rather than guessing a store.
- Live Supabase schema checks confirmed that migrations `001`–`005` have not yet been applied on the connected Supabase instance, so public unauthenticated submissions rely on the local backend store-sync queue until SQL migrations are run live.

---

## 7. AI/ML Intelligence

PulseIQ uses **traditional supervised machine learning and semantic matrix decomposition in Scikit-learn** (not an LLM) trained on `data/feedback_labels_train.csv` (`3,000` labelled records) and `data/feedback_expanded_train.csv` (`69` curated domain examples), validated strictly without data leakage.

### Text Preprocessing & Feature Engineering (`ml/features.py`)
- Normalizes spelling errors, SMS shorthand, retail synonyms, and common Hinglish phrases (`"milkk"` / `"doodh"` → `"milk"`, `"frezr"` → `"freezer"`, `"bheed"` → `"long queue"`, `"baasi"` → `"stale spoiled"`, `"badboo"` → `"foul smell"`, `"thanda nahi"` → `"not cooling"`).
- Extracts combined **Word n-grams `(1, 2)`** and **Character n-grams `char_wb (3, 5)`** via `TfidfVectorizer`.
- Attaches secondary context features for severity/actionability: `pred_issue_type`, `pred_policy_floor`, `pred_is_actionable_cat`, `pred_is_digital_delivery`, `is_routable_store`, `rating_num`, and multilingual `has_harm_signal` (detecting allergic reactions, stomach infection, food poisoning, hospital visits, stitches, or physical assault).

### Five Saved Scikit-learn Models (`models/`)
| # | Model Artifact | Algorithm | Role in Pipeline |
|---|---|---|---|
| 1 | `issue_type_model.joblib` | `LinearSVC` (`C=0.5`, `class_weight="balanced"`) | Classifies feedback into 33 classes (`IT01`–`IT30` issues + `NI01`–`NI03` non-issues). |
| 2 | `issue_calibrator.joblib` | 5-fold Sigmoid `CalibratedClassifierCV` | Converts SVM decision margins into calibrated confidence probabilities (`0.01`–`0.99`). |
| 3 | `semantic_model.joblib` | `TfidfVectorizer` + `TruncatedSVD` (128 dims) + `Normalizer` | LSA semantic embeddings measuring domain relevance (`retail_centroid`) and synonym fallback. |
| 4 | `severity_model.joblib` | `LinearSVC` (`C=0.5`, `class_weight="balanced"`) | Predicts `low`, `medium`, `high`, or `critical`, combined with taxonomy severity floor rules. |
| 5 | `actionable_model.joblib` | `LinearSVC` (`C=0.5`, `class_weight="balanced"`) | Predicts whether operational follow-up is required (`1` vs. `0`), with non-issue guardrails. |

### Actual Verified Evaluation Results
On a **strict leak-free 80/20 stratified holdout split** (`2,400` train / `600` unseen holdout samples from `feedback_labels_train.csv`):

| Task / Model | Accuracy | Precision | Recall | F1-Score | Additional Detail |
|---|---:|---:|---:|---:|---|
| **Issue Type (33 classes)** | 92.17% | 0.9277 (Macro) | 0.9079 (Macro) | **0.9129 (Macro)** | Weighted-F1: `0.9212` |
| **Calibrator Confidence** | — | — | — | — | Mean prob `0.7593` (correct) vs. `0.3371` (wrong) |
| **Semantic LSA (standalone)** | 47.00% | — | — | 0.4650 (Macro) | Used alongside LinearSVC for domain gating |
| **Severity (4 classes + floor)** | 91.17% | 0.927 (Macro) | 0.834 (Macro) | **0.9107 (Weighted)** | Class F1: `critical=0.800`, `high=0.861`, `medium=0.882`, `low=0.943` |
| **Actionable (`0` / `1`)** | 97.17% | 0.9615 | 0.9915 | **0.9763 (Binary)** | Non-issues (`NI01`–`NI03`) locked to `0` |
| **Department Routing (5 depts)** | 94.50% | — | — | 0.9466 (Macro) | Mapped deterministically from `issue_type_id` |

- **5-Fold Cross-Validation (`python -m ml.train`, 3,069 rows):** Combined score `0.9354` (Issue Macro-F1 `0.9227`, Severity Weighted-F1 `0.9231`, Actionable F1 `0.9733`).
- **Unseen Real-World Eval (`data/unseen_eval.csv`):** **40/40 cases passed** across paraphrasing, typos, short messages, Hinglish, non-retail noise, and ambiguous inputs.

---

## 8. System Architecture

PulseIQ maintains clean separation across four layers:

- **Interface Layer (`src/`, `ml/api.py`):** React 19 TypeScript SPA served by Vite (port `3000`, proxying `/api` to `127.0.0.1:8000`) and FastAPI REST endpoints for predictions, store catalog, dashboard aggregation, action status updates, and email retries.
- **Core Business Logic (`ml/unification.py`, `ml/features.py`, `ml/detector.py`):** Store ID normalization, taxonomy boundary checks (`IT10` cold-chain vs. `IT11` general store equipment), combined priority scoring, PII metadata stripping, and weekly emerging surge detection.
- **Data & AI Integration Layer (`ml/predict.py`, `ml/supabase_store.py`, `ml/email_service.py`, `src/services/`):** Loads the 5 `.joblib` models once in memory, persists data to Supabase over REST/RPC under Row Level Security (`supabaseDataService.ts` provides browser-client fallback when needed), queues offline public submissions safely (`ml/.public_customer_queue.local.json`), and sends Resend alerts strictly from backend environment configuration.
- **Automated Verification (`tests/`):** Python `unittest` suites testing ML classification, store isolation, priority bounds, manual-review fallbacks, role isolation, and Resend email routing/retries.

---

## 9. Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend Layer (React 19 + TypeScript + Vite :3000)"]
        PubForm["Public Customer Form (/customer-feedback)"]
        EmpUI["Employee Workspace, Take Action, Analytics & Settings"]
        DirectSB["supabaseDataService.ts (Direct Supabase Fallback)"]
    end

    subgraph Backend["FastAPI Backend (:8000)"]
        API["ml/api.py (/api/v1/predict, /overview, /dashboard, /stores)"]
        Queue["Public Customer Sync Bridge (.public_customer_queue.local.json)"]
    end

    subgraph CoreML["Core Logic & 5-Model ML Pipeline"]
        Prep["ml/features.py & ml/predict.py (5 .joblib Scikit-learn Models)"]
        Unify["ml/unification.py (Store Match, Grouping & Combined Priority)"]
        Detect["ml/detector.py & ml/insights.py (Rising Surges & Briefs)"]
    end

    subgraph External["Database & Email Services"]
        Supa[("Supabase PostgreSQL + Auth + RLS")]
        Resend["Resend Email API (DEPT_EMAIL_* Alerts)"]
    end

    PubForm --> API
    EmpUI --> API
    EmpUI -.-> DirectSB
    DirectSB --> Supa
    API --> Prep
    Prep --> Unify
    Unify --> Detect
    API --> Supa
    API --> Queue
    Queue -->|"Synced on employee login"| Supa
    API -->|"High / Critical escalation"| Resend
```

---

## 10. End-to-End Workflow Diagram

```mermaid
flowchart LR
    A["Customer or Employee Submits Feedback + Store ID"] --> B["Text Normalization (Typos, Synonyms, Hinglish)"]
    B --> C["5-Model Scikit-learn Pipeline"]
    C --> D{"Valid Retail Signal?"}
    D -->|"Non-Retail / Gibberish"| E["NI03: Spam / Irrelevant (No Action Item)"]
    D -->|"Uncertain / Unmatched Retail"| F["UNCERTAIN: Needs Manual Review (Saved Safely)"]
    D -->|"Recognised Issue (IT01-IT30 / NI01-NI02)"| G["Store Match + Canonical Group Key (Store::Issue)"]
    G --> H["Combined Priority (Severity + Cust/Emp Counts + Recency + Safety)"]
    H --> I["Save feedback_records -> ml_predictions -> action_items (Supabase)"]
    I --> J{"High or Critical Actionable?"}
    J -->|"Yes"| K["Route to Responsible Department & Send Resend Alert"]
    J -->|"No"| L["Logged in Unified Employee Workspace & Store Reports"]
    K --> L
```

---

## 11. Technology Stack

| Layer | Technologies Used | Purpose in PulseIQ |
|---|---|---|
| **Frontend UI** | React 19, TypeScript, Vite 8, Tailwind CSS v4 | Responsive dashboards, unified store workspace, and routing |
| **Visualizations** | Recharts, Lucide React, Three.js (`three`), Motion | Trend charts, severity confusion matrix, store heatmap globe, icons |
| **Backend API** | Python, FastAPI, Uvicorn, Pydantic | REST API endpoints, request validation, JWT verification, CORS |
| **Machine Learning** | Scikit-learn (`LinearSVC`, `CalibratedClassifierCV`, `TruncatedSVD`, `TfidfVectorizer`), pandas, NumPy, joblib | 5-model NLP classification, semantic matching, training & serialization |
| **Database & Auth** | Supabase (`@supabase/supabase-js`, PostgreSQL, Row Level Security, RPC) | User authentication, per-role access control, relational storage |
| **Notifications** | Resend REST API (`EMAIL_PROVIDER=resend`) | Department alert delivery (`Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, `HR`) |

---

## 12. Database Design

Defined across `supabase/migrations/001`–`005`:

| Table / View / Function | Role & Key Relationships |
|---|---|
| `public.stores` | Authoritative store master (`store_id` PK, `store_name`, `city`, `region`, `is_active`), pre-seeded with `HYD-024` and regional `ST-*` stores. Readable by both `anon` and `authenticated`. |
| `public.profiles` | User profile & role metadata (`id` FK → `auth.users(id)`, `role`, `department`, `store_id`, `region`). |
| `public.feedback_records` | Original customer & employee submissions (`id`, nullable `user_id` for public customer submissions, `store_id`, `region`, `source`, `source_type`, `submitter_role`, `feedback_text`, `rating`, `canonical_issue_id`, `store_group_key`). |
| `public.ml_predictions` | ML model output linked by `feedback_id` FK → `feedback_records.id` (`issue_type`, `severity`, `actionable`, `department`, `confidence`, `priority`, `model_version`, `prediction_status`). |
| `public.action_items` | Consolidated store-level tasks (`prediction_id` FK → `ml_predictions.id`, `store_id`, `canonical_issue_id`, `store_group_key`, `combined_priority_score`, `customer_report_count`, `employee_report_count`, `assigned_department`, `status`, `linked_feedback_ids`). |
| `public.action_item_feedback_links` | Many-to-many link table mapping grouped `action_item_id` rows to every supporting `feedback_id`. |
| `public.email_notifications` | Tracks Resend email delivery state (`feedback_id` unique, `assigned_department`, `recipient_email`, `status`: `pending`/`sent`/`failed`, `attempts`, `error_message`, `provider_message_id`). |
| `public.department_email_settings` | Per-manager custom department recipient overrides with RLS blocking customer and employee edits. |
| `public.unified_store_feedback_view` | `WITH (security_invoker = true)` view joining feedback, predictions, action items, and email notifications under caller RLS. |
| `public.is_internal_staff()` & `public.submit_public_customer_feedback(...)` | Helper function allowing internal staff (`employee`/`manager`) to read shared store feedback while keeping customers isolated, and `SECURITY DEFINER` RPC enabling anonymous customer inserts without granting `anon` any `SELECT` table access. |

---

## 13. Project Folder Structure

```text
Zenith-2K26-main/
├── ml/                                 # Python ML & FastAPI backend
│   ├── api.py                          # FastAPI REST endpoints & unified dashboard aggregation
│   ├── features.py                     # Text normalization, TF-IDF vectorizers & harm signals
│   ├── train.py                        # 5-fold CV trainer & calibrator for all 5 models
│   ├── predict.py                      # Hybrid inference, confidence gating & safety floor rules
│   ├── unification.py                  # Store ID canonicalization, grouping & combined priority
│   ├── detector.py                     # Emerging surge detector & store ID regex recovery
│   ├── insights.py                     # Generates outputs/intelligence_summary.json & regional briefs
│   ├── supabase_store.py               # Role-aware Supabase REST / RPC client
│   └── email_service.py                # Resend email builder, sender & department routing
├── src/                                # React + TypeScript frontend
│   ├── pages/
│   │   ├── OverviewPage.tsx            # Operational KPI summary & trends
│   │   ├── EmployeeFeedbackPage.tsx    # Unified Customer + Employee store workspace
│   │   ├── IssueExplorerPage.tsx       # Problem Categories & taxonomy explorer
│   │   ├── EmergingAlertsPage.tsx      # Rising Problems detection view
│   │   ├── RegionalReportsPage.tsx     # Weekly store & regional briefs
│   │   ├── ActionCenterPage.tsx        # Unified Take Action task queue
│   │   ├── PerformanceAccuracyPage.tsx # ML benchmarks & live model tracking
│   │   └── SettingsPage.tsx            # Department email & workspace configuration
│   ├── components/                     # Auth portals, CustomerPublicFeedbackPage, TestMLPredictionPanel, layouts
│   ├── services/                       # supabaseDataService.ts & intelligenceService.ts
│   ├── types/intelligence.ts           # TypeScript interfaces
│   └── lib/supabaseClient.ts           # Browser Supabase client
├── supabase/migrations/                # SQL migrations 001 through 005
├── data/                               # RT-05 datasets (feedback.csv, labels, store_master.csv, unseen_eval.csv)
├── models/                             # Saved Scikit-learn .joblib artifacts (5 models)
├── outputs/                            # cv_metrics.json, intelligence_summary.json, regional_briefs.md
├── tests/                              # test_email_notifications.py & test_unified_store_intelligence.py
├── evaluate.py                         # Official RT-05 scoring script
├── package.json                        # Frontend dependencies & scripts
├── vite.config.ts                      # Vite config & /api proxy to 127.0.0.1:8000
├── .env.example                        # Environment variable template (no secrets)
└── README.md                           # Project documentation
```

---

## 14. Installation and Setup

### Prerequisites
- **Node.js** `>= 18` and **npm**
- **Python** `>= 3.11` (tested on Python `3.14`)

### Step 1: Clone & Configure Environment Variables
```bash
git clone https://github.com/rakshithag1311/Zenith-2K26.git
cd Zenith-2K26
```

Create a `.env` file based on `.env.example` (never commit `.env` or any API keys):

```env
# Supabase public client settings
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# Resend backend email alert configuration (server-side only)
EMAIL_PROVIDER=resend
EMAIL_FROM=PulseIQ Alerts <onboarding@resend.dev>
RESEND_API_KEY=your-resend-api-key

DEPT_EMAIL_STORE_OPS=storeops@example.com
DEPT_EMAIL_SUPPLY_CHAIN=supplychain@example.com
DEPT_EMAIL_MERCHANDISING=merchandising@example.com
DEPT_EMAIL_DIGITAL=digital@example.com
DEPT_EMAIL_HR=hr@example.com

# Prototype safety toggle (keep true during testing; set false with verified domain for production)
EMAIL_TEST_MODE=true
ALERT_TEST_EMAIL=your-test-inbox@example.com
```

### Step 2: Apply Supabase SQL Migrations
In **Supabase Dashboard → SQL Editor → New Query**, run the five migration files in strict order:
1. `supabase/migrations/001_complete_pulseiq_schema.sql`
2. `supabase/migrations/002_email_notifications.sql`
3. `supabase/migrations/003_department_email_settings.sql`
4. `supabase/migrations/004_unified_store_intelligence.sql`
5. `supabase/migrations/005_shared_store_feedback_rls.sql`

### Step 3: Install Dependencies & Start Both Servers
```bash
# Install frontend packages
npm install

# Install Python backend & ML dependencies
pip install fastapi uvicorn pydantic pandas numpy scikit-learn joblib
```

Open two terminals in the project root:

```bash
# Terminal 1: Start FastAPI backend + ML API (http://127.0.0.1:8000)
python -m uvicorn ml.api:app --host 127.0.0.1 --port 8000

# Terminal 2: Start Vite React frontend (http://localhost:3000)
npm run dev
```

### Step 4: Run Tests, Linter & Build
```bash
# Backend ML, unification, routing & API test suite (24 tests, mocked external HTTP)
python -m unittest discover -s tests -v

# Strict TypeScript type & unused-symbol checks
npm run lint
npx tsc --noEmit --noUnusedLocals --noUnusedParameters

# Production build
npm run build
```

---

## 15. Example Feedback Processing

Consider Store **HYD-024** receiving two independent reports:

1. **Customer (`in_app`) submits:** `"The freezer is not working and ice cream is melting."`
   - **ML Output:** `issue_type_id = IT10` (`Refrigeration / cold-chain failure`), `severity = high`, `actionable = 1`, `department = Store Operations`, `resolved_store_id = HYD-024`, `store_group_key = HYD-024::IT10`, `source_label = Customer`.
2. **Employee (`staff_shift_note`) submits:** `"The freezer has stopped working since morning."`
   - **ML Output:** `issue_type_id = IT10`, `severity = high`, `actionable = 1`, `department = Store Operations`, `resolved_store_id = HYD-024`, `store_group_key = HYD-024::IT10`, `source_label = Employee`.
3. **Unified Result:**
   - Both original messages remain intact and visible in the **Employee Feedback** workspace for `HYD-024`.
   - **Take Action** groups them into one store-level issue (`HYD-024::IT10`) showing `1 Customer Report` + `1 Employee Report`, combined priority `High`, and routes one consolidated alert workflow to **Store Operations** without creating duplicate action tasks.

---

## 16. Handling Unknown Feedback

PulseIQ separates non-retail noise from genuine unfamiliar store issues using three prediction outcomes:

- **Recognised Issue (`recognised`):** High-confidence match to `IT01`–`IT30` or `NI01`–`NI02`.
- **Non-Retail / Irrelevant (`irrelevant`):** Messages lacking retail domain context (for example, weather queries, sports commentary, code snippets, or gibberish) map to `NI03` with `actionable = 0` so no false store task or email is created.
- **Unmatched / Ambiguous Retail (`new_retail_review`):** When text contains retail or service cues (for example `"The kids ball pit slide in the mall lobby is cracked"` or `"something is not right here"`) but calibrated confidence is below threshold, PulseIQ preserves the feedback record, assigns `Needs Manual Review`, and returns a helpful non-error message:
  > *"This appears to be a retail-related issue, but we could not confidently match it to an existing category. It has been flagged for further review."*

---

## 17. Business Impact

- **Faster Cold-Chain & Safety Response:** Policy severity floors + harm signal features elevate food safety, allergen, hygiene, and slip hazards immediately instead of letting low-severity complaint volume bury them.
- **Zero Lost Cross-Channel Signals:** Correlating customer reviews with internal shift notes confirms real store breakdowns (`2+` independent sources) faster while avoiding duplicate work orders.
- **Clear Accountability:** Every issue maps cleanly to one of five retail departments (`Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, `HR`) with transparent evidence quotes and tracked escalation status.

---

## 18. Current Implementation Status

| Area | Current Status | Details |
|---|---|---|
| **Frontend UI & Unified Workspace** | **Implemented & Verified** | TypeScript checks (`tsc --noEmit --noUnusedLocals --noUnusedParameters`) and Vite production build (`npm run build`) pass with 0 errors and 0 warnings; running live on `http://localhost:3000/`. |
| **5-Model Scikit-learn ML Pipeline** | **Implemented & Verified** | Loaded live on `http://127.0.0.1:8000` (`modelsLoadedCount: 5`); 80/20 holdout evaluated (`92.17%` issue acc, `91.17%` severity acc, `97.17%` actionable acc), `40/40` `unseen_eval.csv`, and `24/24` Python `unittest` pass. |
| **Customer + Employee Store Grouping & Priority** | **Implemented & Tested** | Verified in unit/API integration tests and live `/api/v1/predict` checks across `HYD-024`, `ST-BLR-01`, and custom named stores. |
| **Supabase Migrations (`001`–`005`)** | **Pending Live DB Execution** | Migration SQL files are committed and ready, but not yet applied to the live Supabase project (`ejxsuqzvabhhuvycicdk` still returns `404` on `stores`/`email_notifications`/`submit_public_customer_feedback` RPC). A temporary local backend sync queue bridges public customer submissions until migrations are executed in Supabase. |
| **Resend Production Email Delivery** | **Test Mode / Pending Domain** | 14 unit tests pass using mocked Resend responses. `.env` currently runs with `EMAIL_TEST_MODE=true` and `onboarding@resend.dev`; live multi-department delivery requires verifying a custom domain in Resend and disabling `EMAIL_TEST_MODE`. |

### Attribution, AI Assistance & Dataset Credits
- **Team Work:** Problem framing, unified customer–employee store intelligence workflow, combined priority design, UI integration, and end-to-end verification by the PulseIQ / Zenith 2K26 team (`rakshithag1311`).
- **AI-Assisted Development:** Parts of the codebase refactoring, ML pipeline tuning, SQL migration drafting, and automated test authoring were assisted by AI coding tools (Google Antigravity / Gemini) and verified against the project test suites.
- **Third-Party Libraries & Datasets:** React, Vite, TypeScript, Tailwind CSS, Recharts, Three.js, FastAPI, Scikit-learn, Supabase, Resend, and the RT-05 synthetic dataset & `evaluate.py` scaffold from TalentAP Mega Hackathon 2026 (`PACK_README.md`).

---

## 19. Future Enhancements

- **Apply Migrations `001`–`005` & Enable Supabase Realtime:** Execute all SQL migrations on the live Supabase project and subscribe to Postgres changes so employees see incoming customer reports instantly without manual refresh.
- **Multi-Label Issue Splitting:** Split compound feedback sentences reporting multiple distinct breakdowns into separate linked taxonomy tags automatically.
- **Expanded Training Data for Rare Classes:** Collect additional labelled records for lower-support classes (`IT09`, `IT10`, `IT18`, `IT08`) and verify a custom Resend sending domain for production alerts.
- **Frontend E2E Testing & Code Splitting:** Add Playwright/Vitest UI tests and lazy-load dashboard routes to reduce initial JS chunk size.

---

## 20. Conclusion

PulseIQ demonstrates how practical machine learning, clear architectural separation, and store-level unification can turn fragmented retail noise into reliable operational action. By connecting public and in-app customer voices directly with employee floor notes under exact Store IDs—while preserving uncertainty handling, safety escalation rules, and honest persistence—PulseIQ helps retail teams spot critical store problems earlier and resolve them with confidence.
