CREATE TABLE public.pawapay_callback_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  pawapay_id text,
  pawapay_status text,
  processing_status text NOT NULL DEFAULT 'received',
  note text,
  error text,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.pawapay_callback_log TO service_role;
ALTER TABLE public.pawapay_callback_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read callback log" ON public.pawapay_callback_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.pawapay_callback_log TO authenticated;
CREATE INDEX pawapay_callback_log_created_idx ON public.pawapay_callback_log (created_at DESC);