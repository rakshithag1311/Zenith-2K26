-- PULSEIQ Unified Store-Level Customer + Employee Intelligence Schema (Non-Destructive)
-- Preserves all existing tables, records, and RLS policies. Safe to re-run.
-- Run in Supabase Dashboard -> SQL Editor -> New Query.

BEGIN;

-- 1. Extend `feedback_records` with canonical issue and store group keys
ALTER TABLE public.feedback_records
  ADD COLUMN IF NOT EXISTS canonical_issue_id TEXT,
  ADD COLUMN IF NOT EXISTS store_group_key TEXT;

-- 2. Extend `action_items` with store-level unification and combined priority fields
ALTER TABLE public.action_items
  ADD COLUMN IF NOT EXISTS store_id TEXT,
  ADD COLUMN IF NOT EXISTS canonical_issue_id TEXT,
  ADD COLUMN IF NOT EXISTS store_group_key TEXT,
  ADD COLUMN IF NOT EXISTS combined_priority_score NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS customer_report_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS employee_report_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS latest_reported_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS linked_feedback_ids JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 3. Normalized link table connecting grouped unified action items to every original feedback record
CREATE TABLE IF NOT EXISTS public.action_item_feedback_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_item_id TEXT NOT NULL,
  feedback_id TEXT NOT NULL,
  store_id TEXT,
  canonical_issue_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_action_feedback_link UNIQUE (action_item_id, feedback_id)
);

CREATE INDEX IF NOT EXISTS idx_feedback_records_store_group_key
  ON public.feedback_records(user_id, store_group_key);
CREATE INDEX IF NOT EXISTS idx_feedback_records_canonical_issue
  ON public.feedback_records(user_id, store_id, canonical_issue_id);
CREATE INDEX IF NOT EXISTS idx_action_items_store_group_key
  ON public.action_items(user_id, store_group_key, status);
CREATE INDEX IF NOT EXISTS idx_action_feedback_links_action
  ON public.action_item_feedback_links(action_item_id);
CREATE INDEX IF NOT EXISTS idx_action_feedback_links_feedback
  ON public.action_item_feedback_links(feedback_id);

-- 4. Row Level Security for new link table (preserving strict per-user isolation)
ALTER TABLE public.action_item_feedback_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own action_item_feedback_links" ON public.action_item_feedback_links;
CREATE POLICY "Users manage own action_item_feedback_links"
ON public.action_item_feedback_links FOR ALL TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- 5. Unified Store Feedback View (security_invoker preserves caller RLS on underlying tables)
CREATE OR REPLACE VIEW public.unified_store_feedback_view
WITH (security_invoker = true) AS
SELECT
  f.id AS feedback_id,
  f.user_id,
  f.store_id,
  f.region,
  f.source,
  f.source_type,
  f.submitter_role,
  CASE
    WHEN lower(coalesce(f.submitter_role, '')) = 'employee'
      OR (lower(coalesce(f.submitter_role, '')) NOT IN ('customer', 'imported')
          AND lower(coalesce(f.source_type, f.source, '')) = 'staff_shift_note')
    THEN 'employee'
    ELSE 'customer'
  END AS source_group,
  f.feedback_text,
  f.rating,
  f.status AS feedback_status,
  f.canonical_issue_id,
  f.store_group_key,
  f.created_at,
  p.id AS prediction_id,
  p.issue_type,
  p.severity,
  p.actionable,
  p.department,
  p.confidence,
  p.priority AS prediction_priority,
  a.id AS action_item_id,
  a.status AS action_status,
  a.assigned_department,
  a.assigned_to,
  a.priority AS action_priority,
  a.combined_priority_score,
  a.customer_report_count,
  a.employee_report_count,
  en.status AS notification_status,
  en.assigned_department AS notification_department,
  en.sent_at AS notification_sent_at
FROM public.feedback_records f
LEFT JOIN public.ml_predictions p ON p.feedback_id = f.id
LEFT JOIN public.action_items a ON a.prediction_id = p.id
LEFT JOIN public.email_notifications en ON en.feedback_id = f.id::text;

COMMIT;
