-- Fix Row Level Security (RLS) policies for public.action_items in Supabase.
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.

ALTER TABLE public.action_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert own action_items" ON public.action_items;
CREATE POLICY "Users can insert own action_items"
ON public.action_items
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id
      AND f.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can view own action_items" ON public.action_items;
CREATE POLICY "Users can view own action_items"
ON public.action_items
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id
      AND f.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can update own action_items" ON public.action_items;
CREATE POLICY "Users can update own action_items"
ON public.action_items
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.ml_predictions p
    JOIN public.feedback_records f ON f.id = p.feedback_id
    WHERE p.id = action_items.prediction_id
      AND f.user_id = auth.uid()
  )
);
