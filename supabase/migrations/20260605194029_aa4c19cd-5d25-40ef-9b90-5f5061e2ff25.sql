
CREATE TABLE IF NOT EXISTS public.pdf_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE DEFAULT replace(replace(replace(encode(gen_random_bytes(12), 'base64'), '/', '_'), '+', '-'), '=', ''),
  user_id uuid NOT NULL,
  invoice_id uuid,
  file_path text NOT NULL,
  file_url text NOT NULL,
  recipient_email text,
  recipient_name text,
  invoice_number text,
  document_type text,
  amount numeric,
  currency text,
  downloads integer NOT NULL DEFAULT 0,
  last_downloaded_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pdf_links TO authenticated;
GRANT ALL ON public.pdf_links TO service_role;

ALTER TABLE public.pdf_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage their pdf_links"
  ON public.pdf_links FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS pdf_links_expires_idx ON public.pdf_links(expires_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS pdf_links_user_idx ON public.pdf_links(user_id);
