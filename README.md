# PulseIQ — Turning Store Chatter Into Action: The Voice-of-Store Engine

**Hackathon:** Zenith 2K26 | **Problem Statement:** RT-05 Retail (R5) | **Retail Scenario:** Saffron Retail Group

PulseIQ helps retail stores turn everyday feedback from shoppers and store employees into clear, prioritized operational tasks. Instead of burying urgent complaints inside spreadsheets or disconnected tools, PulseIQ reads incoming messages, identifies the exact problem and store, groups matching reports together, and alerts the right team so issues get fixed fast.

---

## 1. Project Introduction

Retail stores receive feedback from many places every day: online customer reviews, mobile app ratings, support call notes, and messages written by store employees during their shifts. When these messages stay separated, store teams miss important warning signs.

PulseIQ solves this by bringing **customer feedback** and **employee feedback** into one shared store-level workspace. Using trained machine learning models and clear business rules, it automatically figures out what went wrong, how serious it is, which store needs help, and which department should take action.

---

## 2. Problem Statement

Large retail chains such as **Saffron Retail Group** (60 stores across five regions plus online ordering) face four common challenges when managing feedback:

- **Disconnected Systems:** Customer complaints and employee shift notes live in separate places, so teams do not realize when shoppers and staff are reporting the same store failure.
- **Messy Everyday Language:** Real messages contain spelling mistakes, short phrases, synonyms, and Hinglish/transliterated expressions (for example, `"frezr not wrkng"` or `"doodh out of stock"`).
- **Duplicate Clutter vs. Quiet Spikes:** Ten people reporting one broken freezer can create ten duplicate tasks, while a growing problem at one store gets hidden inside chain-wide averages.
- **Slow Hazard Escalation:** Safety risks such as melting frozen food, missing allergy warnings, dirty food areas, or wet floors need fast escalation, not slow manual sorting.

---

## 3. Our Solution

PulseIQ replaces manual sorting with one connected system:

1. **One Shared Store View:** Customers can submit feedback easily, and employees can log shift notes from their workspace. Both sources use the same shared store list and connect through the exact Store ID (for example `HYD-024` or `ST-BLR-01`).
2. **Smart Text Understanding:** Five trained Scikit-learn machine learning models work together with clear safety rules to understand typos, short phrases, synonyms, and Hinglish—without guessing when a message is unclear.
3. **Smart Grouping & Combined Priority:** When customers and employees report the same issue at the same store, PulseIQ links them under one combined problem instead of creating duplicate work. Both sources increase priority, while safety rules protect critical hazards from being outranked by minor complaints.
4. **Honest Status & Alerts:** High and Critical issues route to the responsible department (`Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, or `HR`) and never claim a database save or email alert succeeded unless confirmation is received.

---

## 4. How PulseIQ Works

1. **Feedback Arrives:** A customer submits a review/rating on the public feedback page (`/customer-feedback`) or customer portal, or an employee records a shift note inside the Employee Feedback workspace.
2. **Text Cleaning:** PulseIQ normalizes spelling mistakes, retail shorthand, and Hinglish words so the models focus on the real meaning.
3. **ML Analysis:** Five Scikit-learn models predict the issue category, confidence score, severity level (`Low`, `Medium`, `High`, or `Critical`), and whether staff action is needed.
4. **Store Matching & Grouping:** The system matches the store using its canonical Store ID (never guessing a missing store) and groups matching issues at that store using `Store ID + Problem Category`.
5. **Priority & Department Routing:** Combined priority considers severity, number of customer reports, number of employee reports, repeat complaints, recency, and safety floors, then assigns the responsible department.
6. **Action & Monitoring:** Teams track unified tasks in **Take Action**, review trends in **Overview**, **Problem Categories**, **Rising Problems**, and **Store Reports**, and dispatch High/Critical email alerts through Resend when configured.

---

## 5. Key Features

- **Customer Feedback:** A clean customer-facing page where shoppers pick their store from the shared store catalog, leave an optional rating, and describe what went well or needs fixing—without needing an internal account.
- **Unified Employee Feedback Workspace:** Replaces separate customer/employee dashboards with one workspace showing `Customer` and `Employee` source badges, store/region/category/severity/priority/date filters, an **All Messages** list, and a **Grouped By Store** view.
- **Problem Categories:** Organizes live feedback across 30 operational issue types (from billing queues and stockouts to app crashes and food safety) so teams see where complaints concentrate.
- **Rising Problems & Emerging Alerts:** Detects genuine week-over-week spikes at individual stores before small local failures spread across the region.
- **Regional and Store Reports:** Builds weekly summaries showing top 5 issues, affected stores, supporting customer and employee quotes, and downloadable briefs.
- **Action Center (Take Action):** Shows consolidated store-level problems without creating duplicate tasks, listing customer report count, employee report count, combined priority, supporting messages, status updates, and failed-alert retries.
- **Severity and Priority Engine:** Applies minimum severity floors to safety categories and calculates combined priority across both feedback sources.
- **Department Routing & Email Alerts:** Routes every actionable problem to one of five retail departments and integrates with Resend to notify responsible teams on High/Critical escalations.
- **AI Performance & Accuracy:** Displays model evaluation metrics, confusion matrix results, per-department precision/recall/F1, and live workspace submission counts.
- **Settings & Authentication:** Supports Supabase Email/Password sign-in, Google login, role separation between customers and internal staff, and manager department email configuration.

---

## 6. System Architecture

The diagram below shows how feedback moves from shoppers and store employees through the backend, machine learning engine, storage layer, and department dashboards:

```mermaid
flowchart TB
    subgraph A["A. Users and Input (React + Vite Frontend)"]
        Cust["Customers Submit Feedback (Public & In-App Form)"]
        Emp["Employees Submit Shift Notes (Employee Workspace)"]
    end

    subgraph B["B. Backend Processing & ML Intelligence (FastAPI + Python)"]
        API["Receives Feedback & Validates Input (FastAPI REST API)"]
        Clean["Cleans Text, Typos & Hinglish (Feature Preparation)"]
        ML["Analyses Problem, Severity, Confidence & Actionability (5 Scikit-learn Models + Rule Checks)"]
        Group["Identifies Store & Groups Same Store Issues (Combined Priority Engine)"]
    end

    subgraph C["C. Storage and Communication (Supabase + Resend)"]
        DB[("Stores Feedback, Predictions & Tasks (Supabase PostgreSQL + RLS)")]
        Queue["Temporary Queue When Live DB Migrations Pending (Local Store-Sync Bridge)"]
        Route["Routes to the Right Department (Store Ops, Supply Chain, Merchandising, Digital, HR)"]
        Email["Sends High/Critical Alerts (Resend API — Test Mode Active)"]
    end

    subgraph D["D. Output and Action (Dashboards & Action Center)"]
        Action["Responsible Department Manages Unified Tasks (Take Action Center)"]
        Dash["Displays Insights & Trends (Overview, Problem Categories, Rising Problems, Store Reports, AI Performance)"]
    end

    Cust -->|"Receives Feedback"| API
    Emp -->|"Receives Feedback"| API
    API -->|"Prepares Text"| Clean
    Clean -->|"Analyses the Problem"| ML
    ML -->|"Identifies Severity & Priority"| Group
    Group -->|"Stores Feedback"| DB
    Group -.->|"Syncs When Employee Logs In"| Queue
    Queue -.-> DB
    Group -->|"Routes to the Right Department"| Route
    Route -->|"High / Critical Alert"| Email
    DB -->|"Loads Saved Records"| Action
    DB -->|"Displays Insights"| Dash
    Route --> Action

    classDef userStyle fill:#F1E8C7,stroke:#343D25,stroke-width:1.5px,color:#20251C;
    classDef procStyle fill:#FAF7EC,stroke:#6F7F48,stroke-width:1.5px,color:#20251C;
    classDef storeStyle fill:#DCE2C4,stroke:#343D25,stroke-width:1.5px,color:#20251C;
    classDef outStyle fill:#E9EED9,stroke:#343D25,stroke-width:1.5px,color:#20251C;

    class Cust,Emp userStyle;
    class API,Clean,ML,Group procStyle;
    class DB,Queue,Route,Email storeStyle;
    class Action,Dash outStyle;
```

For full technical architecture layers, folder structure, and Supabase schema details, see [Technical Architecture & Database Reference](docs/ARCHITECTURE_AND_DATABASE.md).

---

## 7. AI/ML Intelligence

### Simple Explanation
PulseIQ does **not** use a generative LLM to guess feedback answers. Instead, it uses five focused, fast **Scikit-learn machine learning models** trained on real retail examples, paired with transparent business rules:
1. Read the feedback sentence and clean common spelling mistakes or Hinglish phrases.
2. Decide which of 33 retail categories best matches the message (and measure how confident the prediction is).
3. Check whether a message is off-topic non-retail noise or a genuine new store issue that a human should review.
4. Estimate how severe the issue is (`Low`, `Medium`, `High`, or `Critical`) while enforcing minimum safety rules for food contamination, allergens, cold-chain failure, hygiene, and injury hazards.
5. Decide whether store staff need to take action or simply log the comment as praise/feedback.

### Technical Details
- **Training Data:** `3,000` labelled records (`data/feedback_labels_train.csv`, Weeks 1–13 across 33 classes) plus `69` curated domain/safety examples (`data/feedback_expanded_train.csv`), evaluated without target leakage (secondary models train on out-of-fold issue predictions).
- **Text Features (`ml/features.py`):** Combined word n-grams `(1, 2)` and character n-grams `char_wb (3, 5)` via `TfidfVectorizer`, domain typo/Hinglish normalization, and a row-level `has_harm_signal` indicator for medical/allergy/injury cues.
- **Five Saved Artifacts (`models/`):**
  1. `issue_type_model.joblib` — Balanced `LinearSVC` (`C=0.5`) predicting 33 classes (`IT01`–`IT30`, `NI01`–`NI03`).
  2. `issue_calibrator.joblib` — 5-fold Sigmoid `CalibratedClassifierCV` estimating prediction probabilities (`< 0.45` triggers manual review).
  3. `semantic_model.joblib` — `TruncatedSVD` (128-component LSA embeddings) checking retail domain similarity and synonym fallback.
  4. `severity_model.joblib` — Balanced `LinearSVC` + taxonomy policy severity floor rules.
  5. `actionable_model.joblib` — Balanced `LinearSVC` + non-issue (`NI01`–`NI03`) guardrail forcing praise/spam to `0`.

Detailed model specifications, per-department metrics, and confusion matrices are documented in [ML Models & Evaluation Report](docs/ML_MODELS_AND_EVALUATION.md).

---

## 8. Testing and Validation

During development, PulseIQ was evaluated across machine learning holdout splits, unseen feedback scenarios, automated Python unit/API suites, TypeScript checks, and live backend/frontend checks.

| Test Area | What Was Tested & Purpose | Actual Result & Scope |
|---|---|---|
| **80/20 Stratified ML Holdout** (`600` unseen rows from `feedback_labels_train.csv`) | Measure true generalization across all 33 classes, severity, actionability, and department routing with zero leakage | **Passed (Offline Holdout):** Issue Acc **92.17%** (Macro-F1 **0.9129**), Severity Acc **91.17%** (`critical` F1 **0.800**, Weighted-F1 **0.9107**), Actionable Binary-F1 **0.9763**, Dept Routing **94.50%** |
| **5-Fold Cross-Validation** (`python -m ml.train`, `N=3,069`) | Validate stability across all training folds and regenerate benchmark metrics | **Passed (CV):** Combined classification score **0.9354** (Issue Macro-F1 **92.27%**, Severity Weighted-F1 **92.31%**, Actionable F1 **97.33%**) |
| **Unseen Real-World Eval** (`data/unseen_eval.csv`) | Check paraphrases, complex English, synonyms, typos, short phrases, Hinglish, non-retail noise, and ambiguous inputs | **40/40 Passed** (curated evaluation benchmark) |
| **Customer–Employee Integration & API Suite** (`tests/test_unified_store_intelligence.py`) | Verify `HYD-024` customer + employee grouping, store isolation, safety priority bounds, PII stripping, unmatched retail fallback, empty/duplicate validation | **10/10 Passed** (automated unit/API tests with in-memory Supabase mocks) |
| **Department Routing & Resend Email Suite** (`tests/test_email_notifications.py`) | Verify 5-department routing, missing recipient checks, failure persistence, duplicate prevention, test-mode rules, and retry endpoints | **14/14 Passed** (mocked Resend & Supabase HTTP transport; not live email proof) |
| **Frontend TypeScript & Build** | Verify strict type checking (`tsc --noEmit --noUnusedLocals --noUnusedParameters`) and Vite production bundle (`npm run build`) | **Passed:** 0 TypeScript errors, 0 unused locals, 0 build errors |
| **Live Server & Endpoint Probe** (`http://localhost:3000/`, `http://127.0.0.1:8000`) | Verify running FastAPI ML inference, shared `/api/v1/stores`, 5-department predictions, and friendly unmatched-retail fallback | **Passed Live** (`modelsLoadedCount: 5`, `67` canonical stores) |
| **Live Supabase & Resend External Verification** | Probe remote Supabase REST tables/RPC and Resend domain configuration | **Pending External Action:** Live DB `stores`, `email_notifications`, and `submit_public_customer_feedback` RPC returned `HTTP 404` (migrations `001`–`005` not yet run on live Supabase); Resend remains in `EMAIL_TEST_MODE=true` |

### Key Observations Discovered & Fixed During Testing
- Adding a multilingual `has_harm_signal` indicator improved unseen holdout `critical` severity F1 from `0.200` to `0.800`.
- An earlier confidence override (`conf < 0.12`) turned unfamiliar retail issues into irrelevant noise; removing it ensures unknown retail problems cleanly save for `Needs Manual Review`.
- Early shift-note tests without a store code produced `UNASSIGNED` records; `normalize_store_id` now marks missing stores cleanly as requiring store identification instead of guessing, and missing email recipients log failures without faking delivery.

---

## 9. Technology Stack

| Area | Technology | Why It Is Used |
|---|---|---|
| **Frontend Website** | React 19, TypeScript, Vite 8, Tailwind CSS v4 | Fast responsive dashboards, strict type safety, and clean styling |
| **Charts & Visuals** | Recharts, Lucide React, Three.js, Motion | Interactive charts, status icons, regional map/globe visuals |
| **Backend Server** | Python, FastAPI, Uvicorn, Pydantic | Clean REST API, request validation, JWT auth verification, CORS |
| **Machine Learning** | Scikit-learn (`LinearSVC`, `CalibratedClassifierCV`, `TruncatedSVD`, `TfidfVectorizer`), pandas, NumPy, joblib | Fast traditional NLP classification, probability calibration, and semantic similarity |
| **Database & Auth** | Supabase PostgreSQL, Row Level Security (RLS), Email & Google OAuth | User accounts, role permissions, and relational record persistence |
| **Email Alerts** | Resend API (`EMAIL_PROVIDER=resend`) | Server-side High/Critical alert delivery to department inboxes |

---

## 10. Real-Life Example

Suppose **Store HYD-024** runs into a cold-chain failure on a busy morning:

1. **A shopper submits via Customer Feedback:** *"The freezer is not working and ice cream is melting."*
   - **PulseIQ analyses it:** Issue `IT10` (*Refrigeration / cold-chain failure*), Severity `High`, Actionable `Yes`, Store `HYD-024`, Department `Store Operations`, Source `Customer`.
2. **A store worker logs an Employee Shift Note:** *"The freezer has stopped working since morning."*
   - **PulseIQ analyses it:** Matches the same `HYD-024::IT10` problem, Source `Employee`.
3. **What the team sees:**
   - Both original messages remain preserved in the **Employee Feedback** workspace under `HYD-024`.
   - **Take Action** shows **one consolidated issue** with `1 Customer Report` + `1 Employee Report`, combined priority `High`, and routes one unified escalation workflow to **Store Operations** without creating duplicate action items.

---

## 11. Installation and Setup

### Prerequisites
- **Node.js** `18+` and **npm**
- **Python** `3.11+`

### 1. Clone and Configure Environment Variables
```bash
git clone https://github.com/rakshithag1311/Zenith-2K26.git
cd Zenith-2K26
```

Copy `.env.example` to `.env` and fill in your credentials (never commit `.env` or secret keys):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

EMAIL_PROVIDER=resend
EMAIL_FROM=PulseIQ Alerts <onboarding@resend.dev>
RESEND_API_KEY=your-resend-api-key

DEPT_EMAIL_STORE_OPS=storeops@example.com
DEPT_EMAIL_SUPPLY_CHAIN=supplychain@example.com
DEPT_EMAIL_MERCHANDISING=merchandising@example.com
DEPT_EMAIL_DIGITAL=digital@example.com
DEPT_EMAIL_HR=hr@example.com

EMAIL_TEST_MODE=true
ALERT_TEST_EMAIL=your-test-inbox@example.com
```

### 2. Apply Supabase SQL Migrations (Live Project)
Open **Supabase Dashboard → SQL Editor → New Query** and run these five files in order:
`001_complete_pulseiq_schema.sql` → `002_email_notifications.sql` → `003_department_email_settings.sql` → `004_unified_store_intelligence.sql` → `005_shared_store_feedback_rls.sql` inside `supabase/migrations/`.

### 3. Install Dependencies and Start Servers
```bash
npm install
pip install fastapi uvicorn pydantic pandas numpy scikit-learn joblib
```

Run backend and frontend in two terminals:

```bash
# Terminal 1 — FastAPI Backend & ML API (http://127.0.0.1:8000)
python -m uvicorn ml.api:app --host 127.0.0.1 --port 8000

# Terminal 2 — Vite React Frontend (http://localhost:3000)
npm run dev
```

### 4. Run Tests and Build Verification
```bash
python -m unittest discover -s tests -v
npm run lint
npm run build
```

---

## 12. Current Implementation Status

| Feature / Component | Honest Status | Details |
|---|---|---|
| **Frontend Workspace, Dashboards & Store Reports** | Implemented & Verified | Builds cleanly (`0` errors/warnings) and renders live backend analytics data. |
| **5-Model Scikit-learn Pipeline & Priority Logic** | Implemented & Verified | All 5 `.joblib` models loaded live; holdout, 5-fold CV, and `40/40` unseen eval passed. |
| **Authentication (Email & Google OAuth)** | Implemented (Base Supabase Ready) | Uses Supabase Auth; role isolation preserved in backend and RLS migrations. |
| **Customer & Employee Store Grouping** | Tested Locally / Ready for Live DB | API endpoints and mocked store tests pass (`HYD-024`, `ST-BLR-01`, custom store names). |
| **Supabase Migrations (`001`–`005`)** | Pending Live DB Execution | SQL files are complete, but not yet executed on live project `ejxsuqzvabhhuvycicdk` (no service-role/admin access locally). Until run, public customer submissions queue safely in `ml/.public_customer_queue.local.json`. |
| **Resend Production Email Delivery** | Test Mode Only | Backend logic & 14 mocked tests pass; `.env` uses `EMAIL_TEST_MODE=true` and sandbox sender `onboarding@resend.dev` until a verified custom domain is added and test mode is disabled. |

---

## 13. Future Scope

- Execute migrations `001`–`005` on the live Supabase project and enable Supabase Realtime subscriptions so newly submitted customer feedback refreshes open employee tabs automatically.
- Support multi-label issue extraction when one long review contains several separate problems.
- Verify a custom Resend sending domain and switch `EMAIL_TEST_MODE=false` for live multi-department inbox routing.
- Add Playwright browser end-to-end tests and route-level React lazy loading (`React.lazy`).

---

## 14. Conclusion

PulseIQ shows how practical machine learning, store-level unification, and clear engineering guardrails turn scattered customer chatter and staff floor notes into fast, accountable action. By preserving every original message, separating unknown issues honestly from noise, weighting both customer and employee evidence, and routing alerts cleanly, PulseIQ gives retail teams an actionable operational advantage at every store.
