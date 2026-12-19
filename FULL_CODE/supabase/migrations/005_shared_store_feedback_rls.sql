-- PULSEIQ Shared Store-Level Customer + Employee Visibility & Authoritative Stores Migration
-- Safe, idempotent, and non-destructive. Run in Supabase Dashboard -> SQL Editor -> New Query.

BEGIN;

-- 1. Ensure `public.stores` is populated with canonical Store IDs (including HYD-024)
CREATE TABLE IF NOT EXISTS public.stores (
  store_id TEXT PRIMARY KEY,
  store_name TEXT NOT NULL,
  city TEXT,
  region TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.stores (store_id, store_name, city, region, is_active) VALUES
  ('HYD-024', 'Hyderabad Store', 'Hyderabad', 'South', true),
  ('ST-BLR-01', 'Indiranagar Store', 'Bengaluru', 'South', true),
  ('ST-HYD-01', 'Banjara Hills Store', 'Hyderabad', 'South', true),
  ('ST-CHN-01', 'T. Nagar Store', 'Chennai', 'South', true),
  ('ST-MUM-02', 'Bandra Store', 'Mumbai', 'West', true),
  ('ST-PUN-03', 'Kothrud Store', 'Pune', 'West', true),
  ('ST-DEL-01', 'Connaught Place Store', 'New Delhi', 'North', true)
ON CONFLICT (store_id) DO NOTHING;

-- 2. Allow anonymous/public customer feedback rows to be stored without requiring a login session (`user_id IS NULL`)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'feedback_records' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE public.feedback_records ALTER COLUMN user_id DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'action_items' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE public.action_items ALTER COLUMN user_id DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'action_item_feedback_links' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE public.action_item_feedback_links ALTER COLUMN user_id DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'email_notifications' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE public.email_notifications ALTER COLUMN user_id DROP NOT NULL;
  END IF;
END $$;

-- 3. Helper function to identify internal staff (employees & managers) without exposing private data to customers
CREATE OR REPLACE FUNCTION public.is_internal_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.role() = 'authenticated' AND (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND lower(coalesce(p.role, 'employee')) NOT IN ('customer', 'shopper', 'user')
    )
    OR (
      NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid())
      AND lower(
        coalesce(
          nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''),
          nullif(auth.jwt() -> 'user_metadata' ->> 'role', ''),
          'employee'
        )
      ) NOT IN ('customer', 'shopper', 'user')
    )
  );
$$;

REVOKE ALL ON FUNCTION public.is_internal_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_internal_staff() TO authenticated;

-- 4. Stores: readable by both public customer portal (anon) and authenticated users
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read stores" ON public.stores;
CREATE POLICY "Public read stores"
ON public.stores FOR SELECT TO anon, authenticated
USING (true);

-- 5. Feedback records:
--    - Authenticated customers can insert/view ONLY their own records.
--    - Anonymous public customer form can insert ONLY customer records (`user_id IS NULL AND submitter_role = 'customer'`).
--    - Internal staff (employees/managers) can view ALL store-level customer + employee records.
DROP POLICY IF EXISTS "Users view own feedback_records" ON public.feedback_records;
CREATE POLICY "Users view own or staff view all feedback_records"
ON public.feedback_records FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_internal_staff());

DROP POLICY IF EXISTS "Users insert own feedback_records" ON public.feedback_records;
CREATE POLICY "Users insert own feedback_records"
ON public.feedback_records FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Anon insert public customer feedback_records" ON public.feedback_records;
CREATE POLICY "Anon insert public customer feedback_records"
ON public.feedback_records FOR INSERT TO anon
WITH CHECK (
  user_id IS NULL
  AND lower(coalesce(submitter_role, 'customer')) = 'customer'
);

-- 6. ML predictions:
DROP POLICY IF EXISTS "Users view own ml_predictions" ON public.ml_predictions;
CREATE POLICY "Users view own or staff view all ml_predictions"
ON public.ml_predictions FOR SELECT TO authenticated
USING (
  public.is_internal_staff()
  OR EXISTS (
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

DROP POLICY IF EXISTS "Anon insert public customer ml_predictions" ON public.ml_predictions;
CREATE POLICY "Anon insert public customer ml_predictions"
ON public.ml_predictions FOR INSERT TO anon
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.feedback_records f
    WHERE f.id = ml_predictions.feedback_id
      AND f.user_id IS NULL
      AND lower(coalesce(f.submitter_role, 'customer')) = 'customer'
  )
);

-- 7. Action items:
DROP POLICY IF EXISTS "Users view own action_items" ON public.action_items;
CREATE POLICY "Users view own or staff view all action_items"
ON public.action_items FOR SELECT TO authenticated
USING (
  public.is_internal_staff()
  OR user_id = auth.uid()
  OR EXISTS (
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
  user_id = auth.uid()
  OR public.is_internal_staff()
);

DROP POLICY IF EXISTS "Anon insert public customer action_items" ON public.action_items;
CREATE POLICY "Anon insert public customer action_items"
ON public.action_items FOR INSERT TO anon
WITH CHECK (
  user_id IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id
      AND f.user_id IS NULL
      AND lower(coalesce(f.submitter_role, 'customer')) = 'customer'
  )
);

DROP POLICY IF EXISTS "Users update own action_items" ON public.action_items;
CREATE POLICY "Users update own or staff update all action_items"
ON public.action_items FOR UPDATE TO authenticated
USING (
  public.is_internal_staff()
  OR user_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id AND f.user_id = auth.uid()
  )
)
WITH CHECK (
  public.is_internal_staff()
  OR user_id = auth.uid()
);

-- 8. Action item feedback links (if table exists):
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'action_item_feedback_links'
  ) THEN
    DROP POLICY IF EXISTS "Users manage own action_item_feedback_links" ON public.action_item_feedback_links;
    CREATE POLICY "Users manage own or staff manage all action_item_feedback_links"
    ON public.action_item_feedback_links FOR ALL TO authenticated
    USING (public.is_internal_staff() OR user_id = auth.uid())
    WITH CHECK (public.is_internal_staff() OR user_id = auth.uid());

    DROP POLICY IF EXISTS "Anon insert public customer action_item_feedback_links" ON public.action_item_feedback_links;
    CREATE POLICY "Anon insert public customer action_item_feedback_links"
    ON public.action_item_feedback_links FOR INSERT TO anon
    WITH CHECK (
      user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.feedback_records f
        WHERE f.id::text = action_item_feedback_links.feedback_id
          AND f.user_id IS NULL
          AND lower(coalesce(f.submitter_role, 'customer')) = 'customer'
      )
    );
  END IF;
END $$;

-- 9. Email notifications (if table exists):
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'email_notifications'
  ) THEN
    DROP POLICY IF EXISTS "Users view own email_notifications" ON public.email_notifications;
    CREATE POLICY "Users view own or staff view all email_notifications"
    ON public.email_notifications FOR SELECT TO authenticated
    USING (public.is_internal_staff() OR user_id = auth.uid());

    DROP POLICY IF EXISTS "Users insert own email_notifications" ON public.email_notifications;
    CREATE POLICY "Users insert own or staff insert email_notifications"
    ON public.email_notifications FOR INSERT TO authenticated
    WITH CHECK (public.is_internal_staff() OR user_id = auth.uid());

    DROP POLICY IF EXISTS "Users update own email_notifications" ON public.email_notifications;
    CREATE POLICY "Users update own or staff update email_notifications"
    ON public.email_notifications FOR UPDATE TO authenticated
    USING (public.is_internal_staff() OR user_id = auth.uid())
    WITH CHECK (public.is_internal_staff() OR user_id = auth.uid());
  END IF;
END $$;

-- 10. Secure RPC for unauthenticated public customer feedback submission
--     Avoids granting `anon` any SELECT access on feedback/prediction/action tables
--     while guaranteeing atomic feedback -> prediction -> action persistence.
CREATE OR REPLACE FUNCTION public.submit_public_customer_feedback(
  p_feedback_text TEXT,
  p_source TEXT DEFAULT 'in_app',
  p_source_type TEXT DEFAULT 'in_app',
  p_store_id TEXT DEFAULT NULL,
  p_region TEXT DEFAULT NULL,
  p_rating SMALLINT DEFAULT NULL,
  p_canonical_issue_id TEXT DEFAULT NULL,
  p_store_group_key TEXT DEFAULT NULL,
  p_issue_type TEXT DEFAULT 'UNCERTAIN: Needs Review',
  p_severity TEXT DEFAULT 'Low',
  p_actionable INTEGER DEFAULT 0,
  p_department TEXT DEFAULT 'Store Operations',
  p_confidence NUMERIC DEFAULT 0.5,
  p_priority TEXT DEFAULT 'Standard',
  p_model_version TEXT DEFAULT 'rt05-tfidf-v1',
  p_prediction_status TEXT DEFAULT 'success',
  p_feedback_status TEXT DEFAULT 'Received',
  p_action_description TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_fb_id public.feedback_records.id%TYPE;
  v_pred_id public.ml_predictions.id%TYPE;
  v_act_id public.action_items.id%TYPE;
  v_act_col_type TEXT;
  v_created_at TIMESTAMPTZ;
  v_clean_text TEXT;
  v_clean_store TEXT;
BEGIN
  v_clean_text := btrim(coalesce(p_feedback_text, ''));
  IF v_clean_text = '' THEN
    RAISE EXCEPTION 'Feedback text cannot be empty.';
  END IF;

  v_clean_store := nullif(upper(btrim(coalesce(p_store_id, ''))), '');

  INSERT INTO public.feedback_records (
    user_id,
    feedback_text,
    source,
    source_type,
    submitter_role,
    store_id,
    region,
    rating,
    status,
    canonical_issue_id,
    store_group_key
  )
  VALUES (
    NULL,
    v_clean_text,
    coalesce(nullif(btrim(p_source), ''), 'in_app'),
    coalesce(nullif(btrim(p_source_type), ''), 'in_app'),
    'customer',
    v_clean_store,
    nullif(btrim(coalesce(p_region, '')), ''),
    p_rating,
    coalesce(nullif(btrim(p_feedback_status), ''), 'Received'),
    nullif(btrim(coalesce(p_canonical_issue_id, '')), ''),
    nullif(btrim(coalesce(p_store_group_key, '')), '')
  )
  RETURNING id, created_at INTO v_fb_id, v_created_at;

  SELECT data_type INTO v_act_col_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'ml_predictions'
    AND column_name = 'actionable';

  IF v_act_col_type = 'boolean' THEN
    INSERT INTO public.ml_predictions (
      feedback_id,
      issue_type,
      severity,
      actionable,
      department,
      confidence,
      priority,
      model_version,
      prediction_status
    )
    VALUES (
      v_fb_id,
      coalesce(nullif(btrim(p_issue_type), ''), 'UNCERTAIN: Needs Review'),
      coalesce(nullif(btrim(p_severity), ''), 'Low'),
      coalesce(p_actionable, 0) = 1,
      coalesce(nullif(btrim(p_department), ''), 'Store Operations'),
      coalesce(p_confidence, 0.5),
      coalesce(nullif(btrim(p_priority), ''), 'Standard'),
      coalesce(nullif(btrim(p_model_version), ''), 'rt05-tfidf-v1'),
      coalesce(nullif(btrim(p_prediction_status), ''), 'success')
    )
    RETURNING id INTO v_pred_id;
  ELSE
    INSERT INTO public.ml_predictions (
      feedback_id,
      issue_type,
      severity,
      actionable,
      department,
      confidence,
      priority,
      model_version,
      prediction_status
    )
    VALUES (
      v_fb_id,
      coalesce(nullif(btrim(p_issue_type), ''), 'UNCERTAIN: Needs Review'),
      coalesce(nullif(btrim(p_severity), ''), 'Low'),
      coalesce(p_actionable, 0),
      coalesce(nullif(btrim(p_department), ''), 'Store Operations'),
      coalesce(p_confidence, 0.5),
      coalesce(nullif(btrim(p_priority), ''), 'Standard'),
      coalesce(nullif(btrim(p_model_version), ''), 'rt05-tfidf-v1'),
      coalesce(nullif(btrim(p_prediction_status), ''), 'success')
    )
    RETURNING id INTO v_pred_id;
  END IF;

  IF coalesce(p_actionable, 0) = 1 OR lower(coalesce(p_severity, '')) IN ('high', 'critical') THEN
    INSERT INTO public.action_items (
      user_id,
      prediction_id,
      action_description,
      assigned_department,
      status,
      priority,
      store_id,
      canonical_issue_id,
      store_group_key,
      customer_report_count,
      employee_report_count,
      latest_reported_at,
      linked_feedback_ids
    )
    VALUES (
      NULL,
      v_pred_id,
      coalesce(nullif(btrim(p_action_description), ''), 'Review customer feedback.'),
      coalesce(nullif(btrim(p_department), ''), 'Store Operations'),
      'Open',
      coalesce(nullif(btrim(p_severity), ''), 'Medium'),
      v_clean_store,
      nullif(btrim(coalesce(p_canonical_issue_id, '')), ''),
      nullif(btrim(coalesce(p_store_group_key, '')), ''),
      1,
      0,
      v_created_at,
      jsonb_build_array(v_fb_id::text)
    )
    RETURNING id INTO v_act_id;

    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'action_item_feedback_links'
    ) THEN
      INSERT INTO public.action_item_feedback_links (
        user_id,
        action_item_id,
        feedback_id,
        store_id,
        canonical_issue_id
      )
      VALUES (
        NULL,
        v_act_id::text,
        v_fb_id::text,
        v_clean_store,
        nullif(btrim(coalesce(p_canonical_issue_id, '')), '')
      )
      ON CONFLICT (action_item_id, feedback_id) DO NOTHING;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'feedback_id', v_fb_id,
    'prediction_id', v_pred_id,
    'action_id', v_act_id,
    'created_at', v_created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_customer_feedback(
  TEXT, TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_customer_feedback(
  TEXT, TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT
) TO anon, authenticated;

COMMIT;
