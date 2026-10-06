CREATE OR REPLACE FUNCTION public.create_lease_payment_request(p_token uuid, p_months integer DEFAULT 1)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_lease record; v_pr_token text; v_months int;
BEGIN
  IF p_token IS NULL THEN RETURN NULL; END IF;
  v_months := LEAST(GREATEST(COALESCE(p_months, 1), 1), 12);
  SELECT * INTO v_lease FROM public.leases WHERE public_token = p_token AND status = 'active';
  IF NOT FOUND OR v_lease.rent_amount <= 0 THEN RETURN NULL; END IF;
  INSERT INTO public.payment_requests (user_id, amount, currency, reference, description, recipient_name)
  VALUES (v_lease.user_id, v_lease.rent_amount * v_months, v_lease.currency,
          'LOYER-' || to_char(now(), 'YYYY-MM'), 'Loyer — ' || v_months || ' mois', v_lease.tenant_name)
  RETURNING public_token INTO v_pr_token;
  RETURN v_pr_token;
END; $$;
GRANT EXECUTE ON FUNCTION public.create_lease_payment_request(uuid, integer) TO anon, authenticated;