
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS shwary_merchant_id text,
  ADD COLUMN IF NOT EXISTS shwary_merchant_key text,
  ADD COLUMN IF NOT EXISTS shwary_country text DEFAULT 'DRC';

CREATE TABLE IF NOT EXISTS public.payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  public_token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  invoice_id uuid,
  debt_id uuid,
  reference text,
  description text,
  recipient_name text,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'CDF',
  country_code text NOT NULL DEFAULT 'DRC',
  client_phone text,
  status text NOT NULL DEFAULT 'pending',
  shwary_tx_id text,
  shwary_reference_id text,
  failure_reason text,
  tx_hash text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_requests_user_idx ON public.payment_requests(user_id);
CREATE INDEX IF NOT EXISTS payment_requests_token_idx ON public.payment_requests(public_token);
CREATE INDEX IF NOT EXISTS payment_requests_shwary_tx_idx ON public.payment_requests(shwary_tx_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_requests TO authenticated;
GRANT SELECT ON public.payment_requests TO anon;
GRANT ALL ON public.payment_requests TO service_role;

ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages payment requests"
  ON public.payment_requests
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Public can view payment requests by token"
  ON public.payment_requests
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE TRIGGER update_payment_requests_updated_at
  BEFORE UPDATE ON public.payment_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
