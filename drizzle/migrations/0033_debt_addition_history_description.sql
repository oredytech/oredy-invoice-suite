CREATE OR REPLACE FUNCTION public.add_debt_catalog_amount(p_debt_id uuid, p_operation_id uuid, p_item jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 u uuid := auth.uid(); d public.debts; p public.products; s public.subscription_services;
 q integer; price numeric; amount numeric; old_total numeric; old_remaining numeric; old_description text; label text;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Session requise'; END IF;
 IF p_operation_id IS NULL THEN RAISE EXCEPTION 'Identifiant requis'; END IF;
 IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id=u AND is_suspended) THEN RAISE EXCEPTION 'Compte suspendu'; END IF;
 SELECT * INTO d FROM public.debts WHERE id=p_debt_id AND user_id=u AND deleted_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Dette indisponible'; END IF;
 IF d.direction IS DISTINCT FROM 'receivable' THEN RAISE EXCEPTION 'La vente concerne uniquement une créance client'; END IF;
 IF EXISTS (SELECT 1 FROM public.debt_history WHERE id=p_operation_id) THEN
   IF NOT EXISTS (SELECT 1 FROM public.debt_history WHERE id=p_operation_id AND debt_id=d.id AND user_id=u AND action='updated' AND changes->'catalogItem'->'to'=p_item) THEN RAISE EXCEPTION 'Opération invalide'; END IF;
   RETURN to_jsonb(d);
 END IF;
 IF (p_item->>'quantity')::numeric <> trunc((p_item->>'quantity')::numeric) THEN RAISE EXCEPTION 'Quantité entière requise'; END IF;
 q := (p_item->>'quantity')::integer; price := (p_item->>'unitPrice')::numeric;
 IF q IS NULL OR q<=0 OR price IS NULL OR price<=0 OR price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Quantité ou prix invalide'; END IF;
 IF p_item->>'kind'='product' THEN
   SELECT * INTO p FROM public.products WHERE id=(p_item->>'id')::uuid AND user_id=u AND is_active AND deleted_at IS NULL FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Produit indisponible'; END IF;
   IF p.quantity_in_stock<q THEN RAISE EXCEPTION 'Stock insuffisant'; END IF;
   label := p.name;
 ELSIF p_item->>'kind'='service' THEN
   SELECT * INTO s FROM public.subscription_services WHERE id=(p_item->>'id')::uuid AND user_id=u AND is_active;
   IF NOT FOUND THEN RAISE EXCEPTION 'Service indisponible'; END IF;
   label := s.name;
 ELSE RAISE EXCEPTION 'Produit ou service requis'; END IF;
 amount := round(q*price,2);
 IF amount<=0 THEN RAISE EXCEPTION 'Montant invalide'; END IF;
 old_total := d.total_amount; old_remaining := d.remaining_amount; old_description := d.product_service;
 UPDATE public.debts SET total_amount=round(total_amount+amount,2),
 remaining_amount=greatest(0,round(total_amount+amount-paid_amount,2)),
 status=CASE WHEN total_amount+amount<=paid_amount THEN 'paid' WHEN paid_amount>0 THEN 'partial' WHEN due_date<current_date THEN 'overdue' ELSE 'pending' END,
 product_service=concat_ws(E'\n',nullif(product_service,''),label || ' × ' || q::text), updated_at=now()
 WHERE id=d.id RETURNING * INTO d;
 IF p_item->>'kind'='product' THEN
   UPDATE public.products SET quantity_in_stock=quantity_in_stock-q,updated_at=now() WHERE id=p.id;
   INSERT INTO public.stock_movements(user_id,product_id,movement_type,quantity,previous_stock,new_stock,reference_type,reference_id,reason)
   VALUES(u,p.id,'exit',q,p.quantity_in_stock,p.quantity_in_stock-q,'debt',d.id,'Ajout à la dette — ' || d.client_name);
 END IF;
 INSERT INTO public.debt_history(id,debt_id,user_id,action,changes) VALUES(p_operation_id,d.id,u,'updated',jsonb_build_object(
 'totalAmount',jsonb_build_object('from',old_total,'to',d.total_amount),
 'remainingAmount',jsonb_build_object('from',old_remaining,'to',d.remaining_amount),
 'productService',jsonb_build_object('from',old_description,'to',d.product_service),
 'addedAmount',jsonb_build_object('from',null,'to',amount),
 'additionCurrency',jsonb_build_object('from',null,'to',d.currency),
 'catalogItem',jsonb_build_object('from',null,'to',p_item)) ||
 CASE WHEN nullif(btrim(p_item->>'description'),'') IS NOT NULL THEN jsonb_build_object('description',jsonb_build_object('from',null,'to',btrim(p_item->>'description'))) ELSE '{}'::jsonb END);
 RETURN to_jsonb(d);
END; $$;
REVOKE ALL ON FUNCTION public.add_debt_catalog_amount(uuid,uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_debt_catalog_amount(uuid,uuid,jsonb) TO authenticated;