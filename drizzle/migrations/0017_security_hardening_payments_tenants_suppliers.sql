-- 1. Reminder logs: the service role bypasses RLS; the "true" check let any role write rows.
DROP POLICY IF EXISTS "Service role manages reminder logs" ON public.payment_reminders_log;

-- 2. Payment requests: no more public table reads; the payment page reads one request by its secret token.
DROP POLICY IF EXISTS "Public can view payment requests by token" ON public.payment_requests;

CREATE OR REPLACE FUNCTION public.get_payment_request_public(p_token text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'public_token', pr.public_token, 'amount', pr.amount, 'currency', pr.currency, 'status', pr.status,
    'reference', pr.reference, 'description', pr.description, 'recipient_name', pr.recipient_name,
    'failure_reason', pr.failure_reason, 'charged_amount', pr.charged_amount, 'charged_currency', pr.charged_currency,
    'in_progress', (pr.pawapay_deposit_id IS NOT NULL OR pr.shwary_tx_id IS NOT NULL), 'completed_at', pr.completed_at)
  FROM public.payment_requests pr
  WHERE p_token IS NOT NULL AND length(p_token) >= 16 AND pr.public_token = p_token
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_payment_request_public(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_payment_request_public(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_merchant_info(p_token text)
RETURNS TABLE(company_name text, rccm text, id_nat text, tax_number text, logo_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.company_name, p.rccm, p.id_nat, p.tax_number,
    (SELECT t.logo_url FROM public.document_templates t
      WHERE t.user_id = p.user_id AND t.logo_url IS NOT NULL AND COALESCE(t.is_admin_template, false) = false
      ORDER BY t.is_default DESC NULLS LAST, t.updated_at DESC LIMIT 1) AS logo_url
  FROM public.payment_requests pr
  JOIN public.profiles p ON p.user_id = pr.user_id
  WHERE p_token IS NOT NULL AND length(p_token) >= 16 AND pr.public_token = p_token
  LIMIT 1;
$$;

-- Owners may create and describe their requests, but amounts, provider state and payouts are server-controlled.
CREATE OR REPLACE FUNCTION public.protect_payment_request()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.amount IS NULL OR NEW.amount <= 0 THEN RAISE EXCEPTION 'Montant invalide'; END IF;
    NEW.public_token := replace(gen_random_uuid()::text, '-', '');
    NEW.status := 'pending';
    NEW.provider := 'pawapay';
    NEW.shwary_tx_id := NULL; NEW.shwary_reference_id := NULL; NEW.tx_hash := NULL;
    NEW.failure_reason := NULL; NEW.completed_at := NULL; NEW.client_phone := NULL;
    NEW.charged_amount := NULL; NEW.charged_currency := NULL; NEW.commission_amount := NULL;
    NEW.pawapay_deposit_id := NULL; NEW.pawapay_payout_id := NULL;
    NEW.payout_status := NULL; NEW.payout_amount := NULL; NEW.payout_phone := NULL; NEW.payout_failure_reason := NULL;
    RETURN NEW;
  END IF;
  -- UPDATE by the owner: only descriptive text may change, and a pending request may be cancelled.
  NEW.user_id := OLD.user_id; NEW.public_token := OLD.public_token;
  NEW.amount := OLD.amount; NEW.currency := OLD.currency; NEW.country_code := OLD.country_code;
  NEW.invoice_id := OLD.invoice_id; NEW.debt_id := OLD.debt_id; NEW.provider := OLD.provider;
  NEW.shwary_tx_id := OLD.shwary_tx_id; NEW.shwary_reference_id := OLD.shwary_reference_id; NEW.tx_hash := OLD.tx_hash;
  NEW.failure_reason := OLD.failure_reason; NEW.completed_at := OLD.completed_at; NEW.client_phone := OLD.client_phone;
  NEW.charged_amount := OLD.charged_amount; NEW.charged_currency := OLD.charged_currency; NEW.commission_amount := OLD.commission_amount;
  NEW.pawapay_deposit_id := OLD.pawapay_deposit_id; NEW.pawapay_payout_id := OLD.pawapay_payout_id;
  NEW.payout_status := OLD.payout_status; NEW.payout_amount := OLD.payout_amount;
  NEW.payout_phone := OLD.payout_phone; NEW.payout_failure_reason := OLD.payout_failure_reason;
  IF NOT (NEW.status = 'cancelled' AND OLD.status = 'pending' AND OLD.pawapay_deposit_id IS NULL) THEN
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS protect_payment_request ON public.payment_requests;
CREATE TRIGGER protect_payment_request BEFORE INSERT OR UPDATE ON public.payment_requests
  FOR EACH ROW EXECUTE FUNCTION public.protect_payment_request();

-- 3. Role / team helpers only answer about the caller (or for trusted server code).
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (_user_id = auth.uid() OR COALESCE(auth.role(), 'service_role') = 'service_role')
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.has_team_access(_user_id uuid, _owner_id uuid, _feature text, _min_level text DEFAULT 'read'::text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (_user_id = auth.uid() OR COALESCE(auth.role(), 'service_role') = 'service_role')
    AND (
      _user_id = _owner_id
      OR EXISTS (
        SELECT 1 FROM public.team_members
        WHERE member_user_id = _user_id AND owner_id = _owner_id AND is_active = true
          AND ((permissions->>_feature = 'write')
            OR (_min_level = 'read' AND permissions->>_feature IN ('read', 'write')))
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.get_team_permission(_user_id uuid, _owner_id uuid, _feature text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN NOT (_user_id = auth.uid() OR _owner_id = auth.uid() OR COALESCE(auth.role(), 'service_role') = 'service_role') THEN 'none'
    ELSE COALESCE((SELECT permissions->>_feature FROM public.team_members
                    WHERE member_user_id = _user_id AND owner_id = _owner_id AND is_active = true), 'none')
  END;
$$;

-- 4. Lease signatures must be a drawn image, never markup.
CREATE OR REPLACE FUNCTION public.sign_lease_with_token(p_token uuid, p_signature text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count int;
BEGIN
  IF p_token IS NULL OR p_signature IS NULL OR length(p_signature) < 10 OR length(p_signature) > 2000000
     OR p_signature !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' THEN
    RETURN false;
  END IF;
  UPDATE public.leases SET tenant_signature = p_signature, tenant_signed_at = now()
   WHERE public_token = p_token AND tenant_signed_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END $$;

-- 5. Tenants are linked to a lease through the private lease link, not by matching an email address.
ALTER TABLE public.leases ADD COLUMN IF NOT EXISTS tenant_user_id uuid;
CREATE INDEX IF NOT EXISTS leases_tenant_user_id_idx ON public.leases(tenant_user_id);

-- Backfill only accounts whose email was verified by Google sign-in.
UPDATE public.leases l SET tenant_user_id = u.id
  FROM auth.users u
 WHERE l.tenant_user_id IS NULL AND l.tenant_email IS NOT NULL
   AND lower(u.email) = lower(l.tenant_email) AND u.id <> l.user_id
   AND COALESCE(u.raw_app_meta_data->>'provider', '') = 'google';

DROP POLICY IF EXISTS "Tenant reads own leases" ON public.leases;
CREATE POLICY "Tenant reads own leases" ON public.leases FOR SELECT TO authenticated
  USING (tenant_user_id IS NOT NULL AND tenant_user_id = auth.uid());

DROP POLICY IF EXISTS "Tenant reads own rent payments" ON public.rent_payments;
CREATE POLICY "Tenant reads own rent payments" ON public.rent_payments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.leases l WHERE l.id = rent_payments.lease_id AND l.tenant_user_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.claim_lease(p_token uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count int;
BEGIN
  IF auth.uid() IS NULL OR p_token IS NULL THEN RETURN false; END IF;
  UPDATE public.leases SET tenant_user_id = auth.uid()
   WHERE public_token = p_token AND user_id <> auth.uid()
     AND (tenant_user_id IS NULL OR tenant_user_id = auth.uid());
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END $$;
REVOKE ALL ON FUNCTION public.claim_lease(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_lease(uuid) TO authenticated;

-- 6. Suppliers are linked through the secret code in their invitation email.
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS invite_token uuid NOT NULL DEFAULT gen_random_uuid();

CREATE OR REPLACE FUNCTION public.protect_supplier_link()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce(current_setting('app.supplier_link', true), '') <> 'on' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.supplier_user_id := NULL; NEW.linked_at := NULL; NEW.invite_token := gen_random_uuid();
    ELSE
      NEW.supplier_user_id := OLD.supplier_user_id; NEW.linked_at := OLD.linked_at;
      NEW.owner_id := OLD.owner_id; NEW.invite_token := OLD.invite_token;
      IF lower(NEW.email) <> lower(OLD.email) THEN
        NEW.supplier_user_id := NULL; NEW.linked_at := NULL; NEW.invite_token := gen_random_uuid();
      END IF;
    END IF;
  END IF;
  NEW.email := lower(trim(NEW.email));
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- Email-only linking is retired: it trusted any account using that address.
CREATE OR REPLACE FUNCTION public.claim_supplier_links()
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = public
AS $$ SELECT 0 $$;
COMMENT ON FUNCTION public.claim_supplier_links() IS 'DEPRECATED: replaced by claim_supplier_invite(uuid)';

CREATE OR REPLACE FUNCTION public.claim_supplier_invite(p_token uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_count int;
BEGIN
  IF auth.uid() IS NULL OR v_email = '' OR p_token IS NULL THEN RETURN 0; END IF;
  PERFORM set_config('app.supplier_link', 'on', true);
  UPDATE public.suppliers
     SET supplier_user_id = auth.uid(), linked_at = now(), invite_token = gen_random_uuid()
   WHERE invite_token = p_token AND lower(email) = v_email
     AND supplier_user_id IS NULL AND owner_id <> auth.uid();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  PERFORM set_config('app.supplier_link', 'off', true);
  RETURN v_count;
END $$;
REVOKE ALL ON FUNCTION public.claim_supplier_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_supplier_invite(uuid) TO authenticated;

-- Invitation sending history (written only by the server; owners can read their own).
CREATE TABLE IF NOT EXISTS public.supplier_invite_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  recipient_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.supplier_invite_log TO authenticated;
GRANT ALL ON public.supplier_invite_log TO service_role;
ALTER TABLE public.supplier_invite_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their supplier invitations" ON public.supplier_invite_log FOR SELECT TO authenticated
  USING (owner_id = auth.uid());
CREATE INDEX IF NOT EXISTS supplier_invite_log_owner_idx ON public.supplier_invite_log(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS supplier_invite_log_supplier_idx ON public.supplier_invite_log(supplier_id, created_at DESC);