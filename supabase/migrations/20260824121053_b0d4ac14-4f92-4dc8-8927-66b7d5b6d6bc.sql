ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS legal_fields_config jsonb;

CREATE TABLE IF NOT EXISTS public.profile_legal_history (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.profile_legal_history TO authenticated;
GRANT ALL ON public.profile_legal_history TO service_role;

ALTER TABLE public.profile_legal_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own legal history"
  ON public.profile_legal_history FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own legal history"
  ON public.profile_legal_history FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS profile_legal_history_user_created_idx
  ON public.profile_legal_history (user_id, created_at DESC);

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS legal_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS legal_history_id uuid REFERENCES public.profile_legal_history(id) ON DELETE SET NULL;