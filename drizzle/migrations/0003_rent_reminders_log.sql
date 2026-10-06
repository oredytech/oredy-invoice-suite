CREATE TABLE public.rent_reminders_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lease_id uuid NOT NULL REFERENCES public.leases(id) ON DELETE CASCADE,
  period text NOT NULL,
  kind text NOT NULL,
  recipient_email text,
  status text NOT NULL DEFAULT 'sent',
  error_message text,
  sent_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.rent_reminders_log TO authenticated;
GRANT ALL ON public.rent_reminders_log TO service_role;
ALTER TABLE public.rent_reminders_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read rent reminders" ON public.rent_reminders_log FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX ON public.rent_reminders_log (lease_id, period, kind);