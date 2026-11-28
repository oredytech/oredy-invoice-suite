ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_listed boolean NOT NULL DEFAULT false;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS order_phone text;
CREATE OR REPLACE FUNCTION public.get_public_shop_products() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'description',p.description,'price',p.price,'currency',p.currency,'image_url',p.image_url,'category',p.category,'unit',p.unit,'available_quantity',p.quantity_in_stock,'seller',coalesce(nullif(pr.company_name,''),'Boutique FACELECT'),'order_phone',p.order_phone) ORDER BY p.updated_at DESC),'[]'::jsonb)
 FROM public.products p LEFT JOIN public.profiles pr ON pr.user_id=p.user_id
 WHERE p.is_listed AND p.is_active AND p.deleted_at IS NULL AND p.quantity_in_stock>0 AND p.image_url IS NOT NULL AND p.order_phone ~ '^\+?[0-9]{8,15}$'
 AND NOT coalesce(pr.is_suspended,false);
$$;
REVOKE ALL ON FUNCTION public.get_public_shop_products() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_shop_products() TO anon, authenticated, service_role;