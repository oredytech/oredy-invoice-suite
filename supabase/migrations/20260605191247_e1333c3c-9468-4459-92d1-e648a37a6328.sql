
-- 1) Realtime: stop broadcasting sensitive tables
ALTER PUBLICATION supabase_realtime DROP TABLE public.debts;
ALTER PUBLICATION supabase_realtime DROP TABLE public.stock_movements;

-- 2) Storage: restrict listing of user-assets to owners only
DROP POLICY IF EXISTS "Assets are publicly accessible" ON storage.objects;
CREATE POLICY "Owners can list their own assets"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'user-assets'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

-- 3) Contracts / signatories: remove broad public policies
DROP POLICY IF EXISTS "Signatories can view with token" ON public.contract_signatories;
DROP POLICY IF EXISTS "Signatories can sign with token" ON public.contract_signatories;
DROP POLICY IF EXISTS "Public can view contracts for signing" ON public.contracts;

-- Secure RPC to fetch contract + signatory only when caller knows the token
CREATE OR REPLACE FUNCTION public.get_contract_for_signing(p_contract_id uuid, p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sig record;
  v_contract record;
BEGIN
  IF p_contract_id IS NULL OR p_token IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT id, contract_id, name, email, role, status, signed_at, signature_data
    INTO v_sig
  FROM public.contract_signatories
  WHERE contract_id = p_contract_id AND signing_token = p_token;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT id, title, content, status, currency, total_amount, start_date, end_date
    INTO v_contract
  FROM public.contracts
  WHERE id = p_contract_id;

  RETURN jsonb_build_object('contract', to_jsonb(v_contract), 'signatory', to_jsonb(v_sig));
END;
$$;

REVOKE ALL ON FUNCTION public.get_contract_for_signing(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_contract_for_signing(uuid, uuid) TO anon, authenticated;

-- Secure RPC to record a signature only when caller knows the token
CREATE OR REPLACE FUNCTION public.sign_contract_with_token(p_token uuid, p_signature text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count int;
BEGIN
  IF p_token IS NULL OR p_signature IS NULL OR length(p_signature) < 10 THEN
    RETURN false;
  END IF;

  UPDATE public.contract_signatories
     SET signature_data = p_signature,
         signed_at = now(),
         status = 'signed'
   WHERE signing_token = p_token
     AND status = 'pending';

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.sign_contract_with_token(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sign_contract_with_token(uuid, text) TO anon, authenticated;

-- 4) Document templates: drop the exposed admin email column
ALTER TABLE public.document_templates DROP COLUMN IF EXISTS created_by_admin_email;

-- 5) Lock down internal SECURITY DEFINER helpers used only inside RLS expressions
REVOKE ALL ON FUNCTION public.is_contract_owner(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_team_access(uuid, uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_team_permission(uuid, uuid, text) FROM PUBLIC;
