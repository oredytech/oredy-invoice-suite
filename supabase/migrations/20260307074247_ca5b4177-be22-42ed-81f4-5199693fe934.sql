
-- Drop overly permissive policies
DROP POLICY IF EXISTS "Signatories can view and sign with token" ON public.contract_signatories;
DROP POLICY IF EXISTS "Signatories can update with token" ON public.contract_signatories;

-- Tighter anon policies using signing_token
CREATE POLICY "Signatories can view with token" ON public.contract_signatories FOR SELECT TO anon
USING (signing_token IS NOT NULL);

CREATE POLICY "Signatories can sign with token" ON public.contract_signatories FOR UPDATE TO anon
USING (signing_token IS NOT NULL AND status = 'pending')
WITH CHECK (status = 'signed');

-- Also allow public read of contract content for signatories
CREATE POLICY "Public can view contracts for signing" ON public.contracts FOR SELECT TO anon
USING (EXISTS (SELECT 1 FROM public.contract_signatories WHERE contract_id = contracts.id));
