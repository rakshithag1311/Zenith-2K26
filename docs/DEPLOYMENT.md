# PulseIQ Deployment Guide

This guide describes how to deploy the **PulseIQ** React/Vite frontend and FastAPI + Scikit-learn backend separately using your GitHub repository (`Zenith-2K26`) while keeping all credentials isolated on the appropriate hosting services.

---

## 1. Security Split: Frontend vs. Backend Environment Variables

Never place secret keys (`RESEND_API_KEY`, `SMTP_PASSWORD`, database credentials, or any Supabase `service_role` key) into frontend hosting settings or variables prefixed with `VITE_`. Everything prefixed with `VITE_` is bundled into public browser JavaScript.

### Frontend Host Variables (Vercel / Netlify / Cloudflare Pages)

| Variable | Required | Value / Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Your Supabase Project URL (`https://<project-ref>.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Yes | Your Supabase public `anon` / publishable client key (safe for browser use with RLS enabled). |
| `VITE_API_BASE_URL` | Yes (prod) | Full URL of your deployed backend `/api/v1` base, e.g. `https://your-backend.onrender.com/api/v1`. |

### Backend Host Variables (Render / Railway / Fly.io)

| Variable | Required | Value / Purpose |
|---|---|---|
| `SUPABASE_URL` | Yes | Same Supabase Project URL (`https://<project-ref>.supabase.co`). |
| `SUPABASE_ANON_KEY` | Yes | Same Supabase `anon` key (backend forwards each user's JWT and enforces RLS). |
| `CORS_ORIGINS` | Recommended | Comma-separated production frontend URL(s), e.g. `https://your-app.vercel.app`. Leave empty only in local dev. |
| `EMAIL_PROVIDER` | Optional | `"auto"`, `"resend"`, or `"smtp"`. |
| `RESEND_API_KEY` | For email alerts | Private Resend API key (`re_...`). **Backend only.** |
| `EMAIL_FROM` | For email alerts | Verified sender address on your Resend domain (e.g. `alerts@yourdomain.com`). |
| `DEPT_EMAIL_STORE_OPS` | For routing alerts | Recipient inbox for **Store Operations**. |
| `DEPT_EMAIL_SUPPLY_CHAIN` | For routing alerts | Recipient inbox for **Supply Chain**. |
| `DEPT_EMAIL_MERCHANDISING` | For routing alerts | Recipient inbox for **Merchandising**. |
| `DEPT_EMAIL_DIGITAL` | For routing alerts | Recipient inbox for **Digital**. |
| `DEPT_EMAIL_HR` | For routing alerts | Recipient inbox for **HR**. |
| `EMAIL_TEST_MODE` | Optional | `"false"` in production; `"true"` only when temporarily testing with `ALERT_TEST_EMAIL`. |
| `ALERT_TEST_EMAIL` | Only if test mode on | Resend-verified sandbox test recipient when `EMAIL_TEST_MODE="true"`. |

---

## 2. Backend Deployment (FastAPI + 5 Scikit-Learn `.joblib` Models)

The backend lives in `ml/api.py` and loads all five serialized `.joblib` models from `models/` relative to the repository root (`MODEL_DIR = ROOT / "models"`), alongside taxonomy/store reference files in `data/`:

- `models/issue_type_model.joblib`
- `models/issue_calibrator.joblib`
- `models/semantic_model.joblib`
- `models/severity_model.joblib`
- `models/actionable_model.joblib`

### Hosting Configuration

- **Root Directory**: Repository root (`.`)
- **Build Command**:
  ```bash
  pip install -r requirements.txt
  ```
- **Start Command**:
  ```bash
  uvicorn ml.api:app --host 0.0.0.0 --port $PORT
  ```
- **Health Check Path**: `/api/v1/health` (confirms `"status": "ok"`, `"modelsLoadedCount": 5`, and `"modelsReady": true`).
- **Python & Package Compatibility**: `requirements.txt` pins the verified environment (`scikit-learn==1.10.0`, `joblib==1.6.0`, `numpy==2.4.4`, `pandas==3.0.2`, `fastapi==0.168.1`, `uvicorn==0.57.0`, `pydantic==2.14.4`). Keep the `scikit-learn` / `joblib` versions aligned so the `.joblib` model artifacts load cleanly (the environment uses Python 3.14; if deploying on an older Python runtime where those exact wheels are unavailable, upgrade the runtime to Python 3.12+ or re-run `python -m ml.train` on the target Python version).

---

## 3. Frontend Deployment (Vite + React)

- **Root Directory**: Repository root (`.`)
- **Build Command**:
  ```bash
  npm ci && npm run build
  ```
- **Output Directory**: `dist`
- **SPA Route Rewrites**: Routes such as `/customer-feedback` and `/portal` are handled client-side in `src/App.tsx`. `vercel.json` is included for Vercel rewrites to `/index.html`. If deploying to Netlify or another static host, add a catch-all rewrite rule `/* /index.html 200`.

---

## 4. Supabase Database & Auth Redirect Checklist

1. **Migrations (`001`–`005`)**: Ensure all files in `supabase/migrations/` (`001_complete_pulseiq_schema.sql` through `005_shared_store_feedback_rls.sql`) have been applied in Supabase SQL Editor. In particular, `005_shared_store_feedback_rls.sql` is required for public unauthenticated submissions on `/customer-feedback` and cross-source store sharing.
2. **Auth Redirect URLs**: In Supabase Dashboard -> **Authentication -> URL Configuration**:
   - Set **Site URL** to your deployed frontend URL (e.g. `https://your-app.vercel.app`).
   - Add `https://your-app.vercel.app` and `https://your-app.vercel.app/**` to **Redirect URLs** so email confirmation links and Google OAuth redirects return to your live frontend instead of `localhost`.

---

## 5. Resend Production Email Checklist

1. Verify your custom sending domain inside the Resend dashboard.
2. Set `EMAIL_FROM` on the backend host to an address on that verified domain (for example, `alerts@yourdomain.com`). Resend's onboarding sender (`onboarding@resend.dev`) only permits delivery to your own verified Resend account email and will block multi-department production recipients.
3. Configure all five `DEPT_EMAIL_*` recipient environment variables on the backend host and set `EMAIL_TEST_MODE="false"`.
