ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS provider_cost_frequency text NOT NULL DEFAULT 'period';

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_provider_cost_frequency_check
  CHECK (provider_cost_frequency IN ('period', 'monthly'));

COMMENT ON COLUMN public.subscriptions.provider_cost_frequency IS 'period: cost covers one customer billing period; monthly: cost is per month and converted to the billing period.';