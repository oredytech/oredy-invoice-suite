CREATE TABLE public.money_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sender_phone text NOT NULL,
  recipient_phone text NOT NULL,
  recipient_name text,
  amount numeric NOT NULL CHECK (amount > 0),
  currency text NOT NULL,
  fee_amount numeric NOT NULL DEFAULT 0,
  total_amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  payout_status text,
  failure_reason text,
  pawapay_deposit_id uuid UNIQUE,
  pawapay_payout_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.money_transfers TO authenticated;
GRANT ALL ON public.money_transfers TO service_role;
ALTER TABLE public.money_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own transfers" ON public.money_transfers FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX money_transfers_user_idx ON public.money_transfers(user_id, created_at DESC);