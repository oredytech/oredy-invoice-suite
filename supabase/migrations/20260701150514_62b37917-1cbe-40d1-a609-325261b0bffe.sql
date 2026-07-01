
ALTER TABLE public.payment_requests
  ADD COLUMN IF NOT EXISTS charged_amount numeric,
  ADD COLUMN IF NOT EXISTS charged_currency text;
