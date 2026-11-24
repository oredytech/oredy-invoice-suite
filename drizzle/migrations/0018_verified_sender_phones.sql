CREATE TABLE public.verified_sender_phones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  phone_number text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, phone_number)
);
GRANT SELECT, DELETE ON public.verified_sender_phones TO authenticated;
GRANT ALL ON public.verified_sender_phones TO service_role;
ALTER TABLE public.verified_sender_phones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own verified sender phones" ON public.verified_sender_phones FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users remove own verified sender phones" ON public.verified_sender_phones FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.sender_phone_otps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  phone_number text NOT NULL,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sender_phone_otps_user_idx ON public.sender_phone_otps (user_id, created_at DESC);
GRANT ALL ON public.sender_phone_otps TO service_role;
ALTER TABLE public.sender_phone_otps ENABLE ROW LEVEL SECURITY;