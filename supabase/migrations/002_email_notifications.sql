-- Email notification tracking for High-Severity RT-05 feedback alerts.
-- Run in Supabase Dashboard -> SQL Editor -> New Query.

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feedback_id TEXT NOT NULL,
  assigned_department TEXT NOT NULL,
  recipient_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  subject TEXT,
  provider TEXT,
  provider_message_id TEXT,
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_email_notifications_feedback_id UNIQUE (feedback_id)
);

CREATE INDEX IF NOT EXISTS idx_email_notifications_user_created
  ON public.email_notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_notifications_status
  ON public.email_notifications(status);

ALTER TABLE public.email_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own email_notifications" ON public.email_notifications;
CREATE POLICY "Users view own email_notifications"
ON public.email_notifications FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own email_notifications" ON public.email_notifications;
CREATE POLICY "Users insert own email_notifications"
ON public.email_notifications FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own email_notifications" ON public.email_notifications;
CREATE POLICY "Users update own email_notifications"
ON public.email_notifications FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

COMMIT;
