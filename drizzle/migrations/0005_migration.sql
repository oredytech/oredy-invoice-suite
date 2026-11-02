ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS payout_phone text;
ALTER TABLE public.payment_requests
  ADD COLUMN IF NOT EXISTS provider text DEFAULT 'pawapay',
  ADD COLUMN IF NOT EXISTS pawapay_deposit_id uuid,
  ADD COLUMN IF NOT EXISTS pawapay_payout_id uuid,
  ADD COLUMN IF NOT EXISTS payout_status text,
  ADD COLUMN IF NOT EXISTS payout_amount numeric,
  ADD COLUMN IF NOT EXISTS payout_phone text,
  ADD COLUMN IF NOT EXISTS commission_amount numeric,
  ADD COLUMN IF NOT EXISTS payout_failure_reason text;
CREATE INDEX IF NOT EXISTS idx_pr_pawapay_deposit ON public.payment_requests(pawapay_deposit_id);
CREATE INDEX IF NOT EXISTS idx_pr_pawapay_payout ON public.payment_requests(pawapay_payout_id);