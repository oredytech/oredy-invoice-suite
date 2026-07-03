
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS auto_reminders_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_days_threshold INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS reminder_repeat_days INTEGER NOT NULL DEFAULT 7;

-- Journal pour éviter de renvoyer plusieurs rappels le même jour pour la même facture
CREATE TABLE IF NOT EXISTS public.payment_reminders_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  days_overdue INTEGER NOT NULL,
  recipient_email TEXT,
  status TEXT NOT NULL DEFAULT 'sent',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_reminders_log TO authenticated;
GRANT ALL ON public.payment_reminders_log TO service_role;

ALTER TABLE public.payment_reminders_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own reminder logs"
  ON public.payment_reminders_log FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role manages reminder logs"
  ON public.payment_reminders_log FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_reminders_log_invoice ON public.payment_reminders_log(invoice_id, sent_at DESC);
