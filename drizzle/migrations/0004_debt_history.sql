CREATE TABLE public.debt_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  debt_id uuid NOT NULL REFERENCES public.debts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  action text NOT NULL DEFAULT 'updated',
  changes jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.debt_history TO authenticated;
GRANT ALL ON public.debt_history TO service_role;
ALTER TABLE public.debt_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read debt history" ON public.debt_history FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Owners add debt history" ON public.debt_history FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.debts d WHERE d.id = debt_id AND d.user_id = auth.uid()));
CREATE INDEX ON public.debt_history (debt_id, created_at DESC);