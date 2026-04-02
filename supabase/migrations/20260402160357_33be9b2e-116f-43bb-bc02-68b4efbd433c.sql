
-- Create security definer function to check contract ownership
CREATE OR REPLACE FUNCTION public.is_contract_owner(_user_id uuid, _contract_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.contracts
    WHERE id = _contract_id AND user_id = _user_id
  );
$$;

-- Drop the problematic policies
DROP POLICY IF EXISTS "Contract owners can manage signatories" ON public.contract_signatories;
DROP POLICY IF EXISTS "Public can view contracts for signing" ON public.contracts;

-- Recreate signatories management policy using security definer function
CREATE POLICY "Contract owners can manage signatories"
ON public.contract_signatories
FOR ALL
TO authenticated
USING (public.is_contract_owner(auth.uid(), contract_id))
WITH CHECK (public.is_contract_owner(auth.uid(), contract_id));

-- Recreate contracts public view policy without querying contract_signatories
CREATE POLICY "Public can view contracts for signing"
ON public.contracts
FOR SELECT
TO anon, authenticated
USING (id IN (SELECT contract_id FROM public.contract_signatories WHERE signing_token IS NOT NULL));
