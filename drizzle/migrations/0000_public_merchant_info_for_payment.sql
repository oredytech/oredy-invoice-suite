CREATE OR REPLACE FUNCTION public.get_public_merchant_info(p_token text)
RETURNS TABLE (
  company_name text,
  rccm text,
  id_nat text,
  tax_number text,
  logo_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.company_name,
    p.rccm,
    p.id_nat,
    p.tax_number,
    (
      SELECT t.logo_url
      FROM public.document_templates t
      WHERE t.user_id = p.user_id
        AND t.logo_url IS NOT NULL
        AND COALESCE(t.is_admin_template, false) = false
      ORDER BY t.is_default DESC NULLS LAST, t.updated_at DESC
      LIMIT 1
    ) AS logo_url
  FROM public.payment_requests pr
  JOIN public.profiles p ON p.user_id = pr.user_id
  WHERE pr.public_token::text = p_token OR pr.id::text = p_token
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_merchant_info(text) TO anon, authenticated;