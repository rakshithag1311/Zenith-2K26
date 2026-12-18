# PulseIQ — Retail Voice-of-Store Intelligence

PulseIQ is a retail feedback intelligence platform built for **Zenith 2K26 (RT-05: Turning Store Chatter Into Action)**. It unifies public **customer feedback** and internal **employee shift notes** by canonical store ID, analyzes every report through a shared 5-model Scikit-learn ML pipeline, groups related store problems to compute combined priority, routes issues to the right department, and supports high-severity email notifications via Resend or SMTP.

---

## 1. Main Project Folders

| Path | Purpose |
|---|---|
| `src/` | React + TypeScript frontend application (`pages/`, `components/`, `services/`, `lib/`, `types/`, `assets/`). |
| `ml/` | FastAPI backend (`api.py`), 5-model ML inference & training (`predict.py`, `train.py`, `features.py`), store-level unification (`unification.py`), emerging anomaly detector (`detector.py`), insights aggregation (`insights.py`), Supabase persistence (`supabase_store.py`), and department email routing (`email_service.py`). |
| `models/` | Pre-trained Scikit-learn `.joblib` artifacts (`issue_type_model.joblib`, `issue_calibrator.joblib`, `semantic_model.joblib`, `severity_model.joblib`, `actionable_model.joblib`). |
| `data/` | Canonical store catalog (`store_master.csv`), issue taxonomy (`issue_taxonomy.csv`), week calendar (`week_calendar.csv`), feedback datasets, and unseen evaluation samples (`unseen_eval.csv`). |
| `supabase/migrations/` | Ordered PostgreSQL schema and Row Level Security (RLS) migrations (`001` through `005`). |
| `tests/` | Python automated unit & integration tests (`test_email_notifications.py`, `test_unified_store_intelligence.py`). |
| `outputs/` & `submission/` | Reference model CV metrics, intelligence summary JSON, and prediction/flag CSVs loaded by backend reference/insights endpoints. |
| Root config files | `package.json`, `package-lock.json`, `requirements.txt`, `tsconfig.json`, `vite.config.ts`, `vercel.json`, `index.html`, `.env.example`, `.gitignore`, `evaluate.py`. |

---

## 2. Technologies Used

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Recharts, Lucide Icons, Supabase JS SDK
- **Backend:** Python, FastAPI, Uvicorn, Pydantic
- **Machine Learning:** Scikit-learn, Pandas, NumPy, Joblib
- **Database & Auth:** Supabase (PostgreSQL + Row Level Security + Auth)
- **Email Alerts:** Resend API / SMTP (backend-only)

---

## 3. Installation

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.12+ (tested with Python 3.14) and **pip**

### Install Dependencies
From inside `FULL_CODE/`:

```bash
# 1. Install Python backend & ML dependencies
pip install -r requirements.txt

# 2. Install Frontend dependencies
npm install
```

---

## 4. Environment Variables

Copy `.env.example` to `.env` inside `FULL_CODE/` (never commit `.env` to Git):

```bash
cp .env.example .env
```

### Required Variables
- `VITE_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`)
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public `anon` / publishable key
- `SUPABASE_URL` — Same Supabase project URL for the FastAPI backend
- `SUPABASE_ANON_KEY` — Same Supabase `anon` key for backend JWT-scoped RLS calls

### Optional / Production Variables
- `VITE_API_BASE_URL` — Frontend API base (default `/api/v1` for Vite dev proxy; set to `https://<backend-host>/api/v1` in production)
- `CORS_ORIGINS` — Comma-separated allowed frontend URLs for FastAPI in production (leave empty locally)
- **Backend-Only Email Notifications** (never prefix with `VITE_`):
  - `EMAIL_PROVIDER` (`auto`, `resend`, or `smtp`)
  - `EMAIL_FROM` (verified sender address)
  - `RESEND_API_KEY` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_USE_TLS`)
  - `DEPT_EMAIL_STORE_OPS`, `DEPT_EMAIL_SUPPLY_CHAIN`, `DEPT_EMAIL_MERCHANDISING`, `DEPT_EMAIL_DIGITAL`, `DEPT_EMAIL_HR`
  - `EMAIL_TEST_MODE` (`false` in production; `true` only when routing to `ALERT_TEST_EMAIL`)
  - `ALERT_TEST_EMAIL` (Resend-verified sandbox recipient when test mode is enabled)

### Database Setup
Run the SQL migration files in `supabase/migrations/` in numeric order (`001` → `005`) in your Supabase SQL Editor before using live database features (including `005_shared_store_feedback_rls.sql` for anonymous customer feedback submission and unified store access).

---

## 5. Running the Application

Open two terminals in `FULL_CODE/`:

**Terminal 1 — FastAPI Backend & ML API (`http://127.0.0.1:8000`)**
```bash
python -m uvicorn ml.api:app --reload --port 8000
```

**Terminal 2 — Vite React Frontend (`http://localhost:3000`)**
```bash
npm run dev
```

Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000` in local development.

---

## 6. Running Tests & Verification

From inside `FULL_CODE/`:

```bash
# Backend unit & integration tests
python -m unittest discover -s tests -v

# Frontend TypeScript check
npm run lint

# Frontend production build check
npm run build
```

You can also evaluate the reference CSV outputs against the official scorer:
```bash
python evaluate.py --submission submission/R5_predictions.csv --truth data/feedback_labels_train.csv
```
