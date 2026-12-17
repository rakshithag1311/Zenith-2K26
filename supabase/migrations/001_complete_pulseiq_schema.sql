-- PULSEIQ Complete Supabase Schema Migration (Non-Destructive)
-- Preserves all existing tables and records. Safe to re-run.
-- Run in Supabase Dashboard -> SQL Editor -> New Query.

BEGIN;

-- 1. Extend existing `profiles` table
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'employee',
  ADD COLUMN IF NOT EXISTS employee_id TEXT,
  ADD COLUMN IF NOT EXISTS department TEXT,
  ADD COLUMN IF NOT EXISTS store_id TEXT,
  ADD COLUMN IF NOT EXISTS region TEXT,
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 2. Extend existing `feedback_records` table
ALTER TABLE public.feedback_records
  ADD COLUMN IF NOT EXISTS submitter_role TEXT NOT NULL DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'online_review',
  ADD COLUMN IF NOT EXISTS rating SMALLINT CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Received',
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 3. Extend existing `ml_predictions` table
ALTER TABLE public.ml_predictions
  ADD COLUMN IF NOT EXISTS priority TEXT,
  ADD COLUMN IF NOT EXISTS model_version TEXT NOT NULL DEFAULT 'rt05-tfidf-v1',
  ADD COLUMN IF NOT EXISTS prediction_status TEXT NOT NULL DEFAULT 'success',
  ADD COLUMN IF NOT EXISTS error_message TEXT;

-- 4. Extend existing `action_items` table
ALTER TABLE public.action_items
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS assigned_to TEXT,
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'Medium',
  ADD COLUMN IF NOT EXISTS due_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS resolution_notes TEXT,
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_manual BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 5. Supporting Reference & Application Tables
CREATE TABLE IF NOT EXISTS public.departments (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  default_sla_hours INTEGER NOT NULL DEFAULT 24,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.departments (id, name, default_sla_hours) VALUES
  ('Store Operations', 'Store Operations', 4),
  ('Supply Chain', 'Supply Chain', 12),
  ('Merchandising', 'Merchandising', 8),
  ('Digital', 'Digital', 4),
  ('HR', 'HR', 6)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.stores (
  store_id TEXT PRIMARY KEY,
  store_name TEXT NOT NULL,
  city TEXT,
  region TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.issue_taxonomy (
  issue_type_id TEXT PRIMARY KEY,
  issue_type TEXT NOT NULL,
  description TEXT,
  owner_function TEXT NOT NULL,
  department_id TEXT REFERENCES public.departments(id),
  policy_severity_floor TEXT NOT NULL DEFAULT 'low',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.action_item_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_item_id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  min_surge_pct INTEGER NOT NULL DEFAULT 200,
  min_confidence INTEGER NOT NULL DEFAULT 78,
  dedup_similarity_threshold INTEGER NOT NULL DEFAULT 88,
  quarantine_unverified BOOLEAN NOT NULL DEFAULT true,
  auto_digest_emails BOOLEAN NOT NULL DEFAULT true,
  languages JSONB NOT NULL DEFAULT '[]'::jsonb,
  dept_mapping JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_feedback_records_user_created ON public.feedback_records(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_records_store_id ON public.feedback_records(store_id);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_feedback_id ON public.ml_predictions(feedback_id);
CREATE INDEX IF NOT EXISTS idx_action_items_prediction_id ON public.action_items(prediction_id);
CREATE INDEX IF NOT EXISTS idx_action_items_department ON public.action_items(assigned_department, status);
CREATE INDEX IF NOT EXISTS idx_action_history_item ON public.action_item_history(action_item_id, created_at DESC);

-- 7. Row Level Security Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ml_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_item_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_taxonomy ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;
CREATE POLICY "Users manage own profile"
ON public.profiles FOR ALL TO authenticated
USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Feedback records
DROP POLICY IF EXISTS "Users view own feedback_records" ON public.feedback_records;
CREATE POLICY "Users view own feedback_records"
ON public.feedback_records FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own feedback_records" ON public.feedback_records;
CREATE POLICY "Users insert own feedback_records"
ON public.feedback_records FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

-- ML predictions
DROP POLICY IF EXISTS "Users view own ml_predictions" ON public.ml_predictions;
CREATE POLICY "Users view own ml_predictions"
ON public.ml_predictions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.feedback_records f
    WHERE f.id = ml_predictions.feedback_id AND f.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users insert own ml_predictions" ON public.ml_predictions;
CREATE POLICY "Users insert own ml_predictions"
ON public.ml_predictions FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.feedback_records f
    WHERE f.id = ml_predictions.feedback_id AND f.user_id = auth.uid()
  )
);

-- Action items
DROP POLICY IF EXISTS "Users view own action_items" ON public.action_items;
CREATE POLICY "Users view own action_items"
ON public.action_items FOR SELECT TO authenticated
USING (
  user_id = auth.uid() OR EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id AND f.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users insert own action_items" ON public.action_items;
CREATE POLICY "Users insert own action_items"
ON public.action_items FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid() OR EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id AND f.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users update own action_items" ON public.action_items;
CREATE POLICY "Users update own action_items"
ON public.action_items FOR UPDATE TO authenticated
USING (
  user_id = auth.uid() OR EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id AND f.user_id = auth.uid()
  )
);

-- Action item history
DROP POLICY IF EXISTS "Users manage own action_item_history" ON public.action_item_history;
CREATE POLICY "Users manage own action_item_history"
ON public.action_item_history FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Workspace settings
DROP POLICY IF EXISTS "Users manage own workspace_settings" ON public.workspace_settings;
CREATE POLICY "Users manage own workspace_settings"
ON public.workspace_settings FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Public read-only reference tables
DROP POLICY IF EXISTS "Public read departments" ON public.departments;
CREATE POLICY "Public read departments" ON public.departments FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read stores" ON public.stores;
CREATE POLICY "Public read stores" ON public.stores FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read issue_taxonomy" ON public.issue_taxonomy;
CREATE POLICY "Public read issue_taxonomy" ON public.issue_taxonomy FOR SELECT TO anon, authenticated USING (true);

COMMIT;
