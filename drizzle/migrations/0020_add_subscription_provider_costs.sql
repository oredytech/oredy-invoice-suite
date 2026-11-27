ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS provider_name text,
  ADD COLUMN IF NOT EXISTS provider_cost numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_own_service boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.subscriptions.provider_name IS 'Internal supplier name; never printed on customer invoices.';
COMMENT ON COLUMN public.subscriptions.provider_cost IS 'Purchase cost paid to the supplier for the same billed period and currency as amount.';
COMMENT ON COLUMN public.subscriptions.is_own_service IS 'True when the user provides the service personally; no external supplier cost is deducted.';