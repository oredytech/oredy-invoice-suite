ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS credit_item jsonb;
CREATE OR REPLACE FUNCTION public.create_credit_debt(p_debt jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  d public.debts;
  p public.products;
  s public.subscription_services;
  item jsonb := p_debt->'creditItem';
  q integer;
  price numeric;
  total numeric;
  did uuid := (p_debt->>'id')::uuid;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Session requise'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id=u AND is_suspended) THEN RAISE EXCEPTION 'Compte suspendu'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(did::text, 0));
  SELECT * INTO d FROM public.debts WHERE id=did;
  IF FOUND THEN
    IF d.user_id<>u THEN RAISE EXCEPTION 'Accès refusé'; END IF;
    RETURN to_jsonb(d);
  END IF;
  IF p_debt->>'direction' IS DISTINCT FROM 'receivable' THEN RAISE EXCEPTION 'La sortie concerne uniquement une créance client'; END IF;
  IF trim(coalesce(p_debt->>'clientName',''))='' OR p_debt->>'dueDate' IS NULL THEN RAISE EXCEPTION 'Client et échéance requis'; END IF;
  IF (item->>'quantity')::numeric<>trunc((item->>'quantity')::numeric) THEN RAISE EXCEPTION 'Quantité entière requise'; END IF;
  q := (item->>'quantity')::integer;
  price := (item->>'unitPrice')::numeric;
  IF q IS NULL OR q<=0 OR price IS NULL OR price<=0 OR price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Quantité ou prix invalide'; END IF;
  IF item->>'kind'='product' THEN
    SELECT * INTO p FROM public.products WHERE id=(item->>'id')::uuid AND user_id=u AND is_active AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Produit indisponible'; END IF;
    IF p.currency IS DISTINCT FROM p_debt->>'currency' THEN RAISE EXCEPTION 'Devise du produit requise'; END IF;
    IF p.quantity_in_stock<q THEN RAISE EXCEPTION 'Stock insuffisant'; END IF;
  ELSIF item->>'kind'='service' THEN
    SELECT * INTO s FROM public.subscription_services WHERE id=(item->>'id')::uuid AND user_id=u AND is_active;
    IF NOT FOUND THEN RAISE EXCEPTION 'Service indisponible'; END IF;
    IF s.default_currency IS DISTINCT FROM p_debt->>'currency' THEN RAISE EXCEPTION 'Devise du service requise'; END IF;
  ELSE RAISE EXCEPTION 'Produit ou service requis'; END IF;
  IF nullif(p_debt->>'clientId','') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.clients WHERE id=(p_debt->>'clientId')::uuid AND user_id=u) THEN RAISE EXCEPTION 'Client invalide'; END IF;
  total := round(q*price,2);
  INSERT INTO public.debts(id,user_id,client_id,client_name,total_amount,paid_amount,remaining_amount,currency,due_date,status,notes,client_whatsapp,client_email,product_service,direction,credit_item)
  VALUES(did,u,nullif(p_debt->>'clientId','')::uuid,p_debt->>'clientName',total,0,total,p_debt->>'currency',(p_debt->>'dueDate')::date,'pending',p_debt->>'notes',p_debt->>'clientWhatsapp',p_debt->>'clientEmail',CASE WHEN item->>'kind'='product' THEN p.name ELSE s.name END || ' × ' || q::text,'receivable',item) RETURNING * INTO d;
  IF item->>'kind'='product' THEN
    UPDATE public.products SET quantity_in_stock=quantity_in_stock-q,updated_at=now() WHERE id=p.id;
    INSERT INTO public.stock_movements(user_id,product_id,movement_type,quantity,previous_stock,new_stock,reference_type,reference_id,reason)
    VALUES(u,p.id,'exit',q,p.quantity_in_stock,p.quantity_in_stock-q,'debt',did,'Vente à crédit — ' || d.client_name);
  END IF;
  RETURN to_jsonb(d);
END; $$;
REVOKE ALL ON FUNCTION public.create_credit_debt(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_credit_debt(jsonb) TO authenticated;
