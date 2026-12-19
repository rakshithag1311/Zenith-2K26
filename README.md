# PulseIQ — Turning Store Chatter Into Action: The Voice-of-Store Engine

I would love for you to test the live site!  
**[Explore PulseIQ](https://zenith-tan-mu.vercel.app)** · **[GitHub Repository](https://github.com/rakshithag1311/Zenith-2K26)**

**Hackathon:** Zenith 2K26 · **Problem Statement:** RT-05 Retail (R5) · **Retail Scenario:** Saffron Retail Group (60 Stores)

---

## 1. About PulseIQ

PulseIQ helps retail teams turn messy daily feedback from customers and store employees into clear, prioritized store actions. Instead of managing customer complaints and staff shift notes in separate tools, PulseIQ analyses both sources through one machine learning pipeline, links reports using the canonical Store ID, groups matching problems together, and routes urgent issues to the right department.

---

## 2. Problem We Solve

- **Disconnected Feedback Channels:** Online reviews, app ratings, call notes, and staff floor notes live separately, hiding when shoppers and employees report the exact same problem at a store.
- **Noisy Everyday Language:** Real messages contain typos, short phrases, synonyms, and code-mixed Hinglish or transliterated Tamil/Marathi expressions (for example, `"frezr not wrkng"` or `"doodh out of stock"`).
- **Duplicate Clutter:** Repeated reports about one failure create duplicate tasks while masking localized spikes inside chain-wide averages.
- **Safety Delays:** Cold-chain failures, hygiene lapses, allergen errors, and physical hazards need immediate minimum severity rules rather than manual sorting.

---

## 3. Key Features

- **Public Customer Feedback (`/customer-feedback`):** Shoppers pick a store from the shared store catalog, add an optional rating, and submit feedback without needing an internal login.
- **Unified Employee Feedback Workspace:** Combines `Customer` and `Employee` reports in one store view with source badges, filters (store, region, category, severity, priority, date), **All Messages**, and **Grouped By Store** tabs.
- **5-Model Retail ML Pipeline:** Classifies feedback across 33 categories (`IT01`–`IT30`, `NI01`–`NI03`), scores confidence, enforces safety severity floors, determines actionability, and flags unclear retail complaints for manual review instead of guessing.
- **Combined Priority & Grouping:** Merges related customer and employee reports under `Store ID + Issue Category`, increases priority when both sources confirm an issue, and prevents low-severity complaints from outranking safety issues.
- **Take Action Center:** Tracks consolidated store-level tasks (customer count, employee count, supporting messages, status, and alert retries) without creating duplicate tickets.
- **Analytics & Emerging Detection:** Includes **Overview**, **Problem Categories**, **Rising Problems** (week-over-week spike detection), **Regional & Store Reports**, and **AI Performance** based on stored data and evaluation metrics.
- **Department Routing & Email Alerts:** Assigns actionable problems to `Store Operations`, `Supply Chain`, `Merchandising`, `Digital`, or `HR`, with server-side Resend/SMTP alerting and failure retry support.
- **Auth & Role Separation:** Uses Supabase Email/Password and Google OAuth, keeping customer submissions isolated from internal staff data.

---

## 4. How PulseIQ Works

1. **Collect Feedback:** A shopper submits feedback at `/customer-feedback`, or a staff member records a shift note inside **Employee Feedback**.
2. **Clean Text:** Preprocessing normalizes typos, retail abbreviations (`oos`, `frzr`), Hinglish terms, and safety/harm cues.
3. **Run Shared ML Analysis:** Five saved Scikit-learn models (no generative LLM) predict issue category, calibrated confidence, severity (`Low`, `Medium`, `High`, `Critical`), and actionability (`0` or `1`). Unfamiliar retail messages with low confidence are flagged for **Needs Manual Review**.
4. **Match Store & Group Issues:** Feedback attaches to a canonical Store ID (missing stores stay marked as requiring identification, never guessed) and groups by `Store ID + Canonical Issue`.
5. **Compute Priority & Route:** Priority combines severity, safety rules, customer + employee report counts, repeat frequency, and recency, then routes one consolidated task to the responsible department.

**Example (`HYD-024`):** When a customer writes *"The freezer is not working and ice cream is melting"* and an employee logs *"The freezer has stopped working since morning"* for Store `HYD-024`, both original messages remain visible in the store workspace while **Take Action** opens one combined `High` task for **Store Operations** showing both reports as evidence.

---

## 5. System Architecture

The diagram below shows how feedback travels from shoppers and employees through the FastAPI ML backend, Supabase storage, Resend alerts, and internal dashboards:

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

For deeper technical references, see [Technical Architecture & Database](docs/ARCHITECTURE_AND_DATABASE.md), [ML Models & Evaluation](docs/ML_MODELS_AND_EVALUATION.md), and [Deployment Guide](docs/DEPLOYMENT.md).

---

## 6. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Recharts, Lucide Icons, Three.js, Motion |
| **Backend** | Python (3.12+ / 3.14), FastAPI, Uvicorn, Pydantic |
| **Machine Learning** | Scikit-learn (`LinearSVC`, `CalibratedClassifierCV`, `TruncatedSVD`, `TfidfVectorizer`), pandas, NumPy, joblib |
| **Database & Auth** | Supabase PostgreSQL, Row Level Security (RLS), Email & Google OAuth |
| **Email & Hosting** | Resend API / SMTP (backend-only), Vercel (`api/index.py` serverless Python + Vite SPA) |

---

## 7. Project Structure

```text
Zenith-2K26/
├── src/                   # React + TypeScript UI pages, components & Supabase/API services
├── ml/                    # FastAPI server, ML training/inference, unification, detector & email routing
├── api/index.py           # Vercel serverless entrypoint exposing the FastAPI app
├── models/                # Five trained .joblib Scikit-learn models
├── data/                  # Store catalog (60 stores), issue taxonomy (33 classes), training & eval CSVs
├── supabase/migrations/   # Ordered PostgreSQL schema & RLS migrations (001 through 005)
├── tests/                 # Automated unit & API integration tests (24 tests)
├── docs/                  # Architecture, ML evaluation, and deployment documentation
├── FULL_CODE/             # Clean packaged copy prepared for hackathon submission
├── package.json           # Frontend Node dependencies and npm scripts
├── requirements.txt       # Python backend and ML dependencies
└── vercel.json            # Vercel Vite SPA + Python API routing configuration
```

---

## 8. Installation and Setup

### Prerequisites
- **Node.js** `18+` and **npm**
- **Python** `3.12+` *(tested with Python `3.14`)* and **pip**

### 1. Clone and Install Dependencies
```bash
git clone https://github.com/rakshithag1311/Zenith-2K26.git
cd Zenith-2K26

npm install
pip install -r requirements.txt
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (never commit `.env` or real secrets):
```bash
cp .env.example .env
```

### 3. Apply Supabase Database Migrations
Open **Supabase Dashboard → SQL Editor** and run the five files inside `supabase/migrations/` in numeric order (`001` → `005`):
- `001_complete_pulseiq_schema.sql` through `005_shared_store_feedback_rls.sql`.

---

## 9. How to Run the Project

Run the backend and frontend in two separate terminals from the repository root:

```bash
# Terminal 1 — Start FastAPI + ML Backend (http://127.0.0.1:8000)
python -m uvicorn ml.api:app --host 127.0.0.1 --port 8000

# Terminal 2 — Start React Vite Frontend (http://localhost:3000)
npm run dev
```

Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000` during local development.

---

## 10. Testing and Verification

| Check | Command / Source | Verified Result & Scope |
|---|---|---|
| **80/20 Stratified ML Holdout** (`600` rows) | Untouched 20% split of `data/feedback_labels_train.csv` | Issue Acc **92.17%** (Macro-F1 **0.9129**), Severity Acc **91.17%** (Weighted-F1 **0.9107**), Actionable F1 **0.9763**, Dept Routing **94.50%** *(offline holdout)* |
| **5-Fold Cross-Validation** (`N=3,069`) | `python -m ml.train` → `outputs/cv_metrics.json` | Combined score **0.9354** (Issue Macro-F1 **92.27%**, Severity Weighted-F1 **92.31%**, Actionable F1 **97.33%**) |
| **Unseen Real-World Eval** | `data/unseen_eval.csv` | **40/40 Passed** *(curated paraphrase/typo/Hinglish/edge-case benchmark)* |
| **Backend Integration & Email Suites** | `python -m unittest discover -s tests -v` | **24/24 Passed** (`10` store unification + `14` email routing tests; uses mocked Supabase & Resend transports) |
| **Frontend Lint & Build** | `npm run lint` & `npm run build` | Passed with `0` TypeScript errors and clean Vite production bundle |
| **Live Vercel Deployment** | `https://zenith-tan-mu.vercel.app` | Verified HTTP `200` on `/`, `/customer-feedback`, `/api/v1/health` (`modelsLoadedCount: 5`), and `/api/v1/stores` (`67` stores) |

**What Still Requires External Setup:**
- Live database persistence across sessions requires ensuring migrations `001`–`005` are executed in your Supabase SQL Editor and adding `https://zenith-tan-mu.vercel.app/**` to Supabase **Authentication → URL Configuration**.
- Real department inbox email delivery requires setting `RESEND_API_KEY`, a verified Resend domain sender in `EMAIL_FROM`, all five `DEPT_EMAIL_*` recipient addresses, and `EMAIL_TEST_MODE=false` on the backend host (otherwise Resend remains restricted to test mode).

---

## 11. Environment Variables and Configuration

Reference [.env.example](.env.example) for exact variable names. Keep secrets strictly on the backend host — never prefix private keys with `VITE_`.

| Variable | Where Set | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Frontend & `.env` | Public Supabase project URL and `anon` client key (safe with RLS). |
| `VITE_API_BASE_URL` | Frontend | `/api/v1` (same-origin Vite proxy or Vercel deployment) or full backend `/api/v1` URL. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Backend | Used by FastAPI for JWT-scoped Supabase REST calls under RLS. |
| `CORS_ORIGINS`, `VERCEL_SUPPORT_LARGE_FUNCTIONS` | Backend | Allowed frontend origins (`CORS`) and Vercel Python bundle limit (`1`). |
| `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY`, `SMTP_*` | Backend Only | High-severity alert mail provider settings (Resend or SMTP). |
| `DEPT_EMAIL_STORE_OPS`, `DEPT_EMAIL_SUPPLY_CHAIN`, `DEPT_EMAIL_MERCHANDISING`, `DEPT_EMAIL_DIGITAL`, `DEPT_EMAIL_HR` | Backend Only | Target recipient emails for each of the five departments. |
| `EMAIL_TEST_MODE`, `ALERT_TEST_EMAIL` | Backend Only | Optional single-recipient sandbox testing toggle (`false` in production). |
