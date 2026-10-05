CREATE TABLE public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  property_type text NOT NULL DEFAULT 'appartement',
  address text,
  city text,
  description text,
  default_rent numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.properties TO authenticated;
GRANT ALL ON public.properties TO service_role;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages properties" ON public.properties FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  tenant_name text NOT NULL,
  tenant_email text,
  tenant_phone text,
  rent_amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  due_day integer NOT NULL DEFAULT 5,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  auto_renew boolean NOT NULL DEFAULT true,
  deposit_amount numeric NOT NULL DEFAULT 0,
  deposit_status text NOT NULL DEFAULT 'pending',
  terms text,
  status text NOT NULL DEFAULT 'active',
  tenant_signature text,
  tenant_signed_at timestamptz,
  public_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leases TO authenticated;
GRANT ALL ON public.leases TO service_role;
ALTER TABLE public.leases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages leases" ON public.leases FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Tenant reads own leases" ON public.leases FOR SELECT TO authenticated
  USING (tenant_email IS NOT NULL AND lower(tenant_email) = lower(auth.jwt()->>'email'));

CREATE TABLE public.rent_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lease_id uuid NOT NULL REFERENCES public.leases(id) ON DELETE CASCADE,
  period text NOT NULL,
  amount numeric NOT NULL,
  currency text NOT NULL,
  paid_at date NOT NULL DEFAULT CURRENT_DATE,
  method text NOT NULL DEFAULT 'cash',
  receipt_number text,
  payment_request_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rent_payments TO authenticated;
GRANT ALL ON public.rent_payments TO service_role;
ALTER TABLE public.rent_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages rent payments" ON public.rent_payments FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Tenant reads own rent payments" ON public.rent_payments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.leases l WHERE l.id = lease_id AND l.tenant_email IS NOT NULL AND lower(l.tenant_email) = lower(auth.jwt()->>'email')));

CREATE TABLE public.property_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lease_id uuid NOT NULL REFERENCES public.leases(id) ON DELETE CASCADE,
  inspection_type text NOT NULL DEFAULT 'entry',
  inspection_date date NOT NULL DEFAULT CURRENT_DATE,
  general_condition text NOT NULL DEFAULT 'bon',
  notes text,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_inspections TO authenticated;
GRANT ALL ON public.property_inspections TO service_role;
ALTER TABLE public.property_inspections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages inspections" ON public.property_inspections FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Tenant reads own inspections" ON public.property_inspections FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.leases l WHERE l.id = lease_id AND l.tenant_email IS NOT NULL AND lower(l.tenant_email) = lower(auth.jwt()->>'email')));

CREATE TRIGGER update_properties_updated_at BEFORE UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_leases_updated_at BEFORE UPDATE ON public.leases FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.get_lease_portal(p_token uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_lease record; v_res jsonb;
BEGIN
  IF p_token IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO v_lease FROM public.leases WHERE public_token = p_token;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT jsonb_build_object(
    'lease', jsonb_build_object('id', v_lease.id, 'tenant_name', v_lease.tenant_name, 'rent_amount', v_lease.rent_amount,
       'currency', v_lease.currency, 'due_day', v_lease.due_day, 'start_date', v_lease.start_date, 'end_date', v_lease.end_date,
       'deposit_amount', v_lease.deposit_amount, 'deposit_status', v_lease.deposit_status, 'terms', v_lease.terms,
       'status', v_lease.status, 'tenant_signed_at', v_lease.tenant_signed_at),
    'property', (SELECT jsonb_build_object('name', p.name, 'address', p.address, 'city', p.city, 'property_type', p.property_type) FROM public.properties p WHERE p.id = v_lease.property_id),
    'landlord', (SELECT jsonb_build_object('company_name', pr.company_name, 'phone', pr.company_phone, 'email', pr.company_email) FROM public.profiles pr WHERE pr.user_id = v_lease.user_id),
    'payments', COALESCE((SELECT jsonb_agg(jsonb_build_object('period', r.period, 'amount', r.amount, 'currency', r.currency, 'paid_at', r.paid_at, 'receipt_number', r.receipt_number, 'method', r.method) ORDER BY r.paid_at DESC) FROM public.rent_payments r WHERE r.lease_id = v_lease.id), '[]'::jsonb)
  ) INTO v_res;
  RETURN v_res;
END; $$;
GRANT EXECUTE ON FUNCTION public.get_lease_portal(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.sign_lease_with_token(p_token uuid, p_signature text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count int;
BEGIN
  IF p_token IS NULL OR p_signature IS NULL OR length(p_signature) < 10 THEN RETURN false; END IF;
  UPDATE public.leases SET tenant_signature = p_signature, tenant_signed_at = now()
   WHERE public_token = p_token AND tenant_signed_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END; $$;
GRANT EXECUTE ON FUNCTION public.sign_lease_with_token(uuid, text) TO anon, authenticated;