-- Manager-only non-secret department recipient email configuration.
-- Provider secrets (RESEND_API_KEY, SMTP_PASSWORD) MUST remain in backend .env only.
-- Run in Supabase Dashboard -> SQL Editor -> New Query.

BEGIN;

CREATE TABLE IF NOT EXISTS public.department_email_settings (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  department TEXT NOT NULL CHECK (
    department IN ('Store Operations', 'Supply Chain', 'Merchandising', 'Digital', 'HR')
  ),
  recipient_email TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, department)
);

CREATE INDEX IF NOT EXISTS idx_dept_email_settings_user
  ON public.department_email_settings(user_id);

ALTER TABLE public.department_email_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Managers view own department_email_settings" ON public.department_email_settings;
CREATE POLICY "Managers view own department_email_settings"
ON public.department_email_settings FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  AND lower(
    coalesce(
      nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''),
      nullif(auth.jwt() -> 'user_metadata' ->> 'role', ''),
      'manager'
    )
  ) NOT IN ('customer', 'shopper', 'user', 'employee', 'staff', 'associate', 'store_staff')
);

DROP POLICY IF EXISTS "Managers upsert own department_email_settings" ON public.department_email_settings;
CREATE POLICY "Managers upsert own department_email_settings"
ON public.department_email_settings FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND lower(
    coalesce(
      nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''),
      nullif(auth.jwt() -> 'user_metadata' ->> 'role', ''),
      'manager'
    )
  ) NOT IN ('customer', 'shopper', 'user', 'employee', 'staff', 'associate', 'store_staff')
);

DROP POLICY IF EXISTS "Managers update own department_email_settings" ON public.department_email_settings;
CREATE POLICY "Managers update own department_email_settings"
ON public.department_email_settings FOR UPDATE TO authenticated
USING (
  user_id = auth.uid()
  AND lower(
    coalesce(
      nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''),
      nullif(auth.jwt() -> 'user_metadata' ->> 'role', ''),
      'manager'
    )
  ) NOT IN ('customer', 'shopper', 'user', 'employee', 'staff', 'associate', 'store_staff')
)
WITH CHECK (
  user_id = auth.uid()
  AND lower(
    coalesce(
      nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''),
      nullif(auth.jwt() -> 'user_metadata' ->> 'role', ''),
      'manager'
    )
  ) NOT IN ('customer', 'shopper', 'user', 'employee', 'staff', 'associate', 'store_staff')
);

COMMIT;
