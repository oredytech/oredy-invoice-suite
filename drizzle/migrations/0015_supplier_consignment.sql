CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  supplier_user_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  linked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX suppliers_owner_email_uq ON public.suppliers (owner_id, lower(email));
CREATE INDEX suppliers_user_idx ON public.suppliers (supplier_user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suppliers TO authenticated;
GRANT ALL ON public.suppliers TO service_role;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage their suppliers" ON public.suppliers FOR ALL TO authenticated
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Suppliers see their shop links" ON public.suppliers FOR SELECT TO authenticated
  USING (supplier_user_id = auth.uid());

-- Only the claim function may link an account; owners cannot attach an arbitrary user.
CREATE OR REPLACE FUNCTION public.protect_supplier_link()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(current_setting('app.supplier_link', true), '') <> 'on' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.supplier_user_id := NULL; NEW.linked_at := NULL;
    ELSE
      NEW.supplier_user_id := OLD.supplier_user_id; NEW.linked_at := OLD.linked_at;
      NEW.owner_id := OLD.owner_id;
      IF lower(NEW.email) <> lower(OLD.email) THEN NEW.supplier_user_id := NULL; NEW.linked_at := NULL; END IF;
    END IF;
  END IF;
  NEW.email := lower(trim(NEW.email));
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER protect_supplier_link BEFORE INSERT OR UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.protect_supplier_link();

CREATE TABLE public.supplier_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  supplier_user_id uuid NOT NULL,
  product_name text NOT NULL CHECK (length(trim(product_name)) BETWEEN 1 AND 160),
  description text,
  sku text,
  unit text NOT NULL DEFAULT 'pièce',
  quantity integer NOT NULL CHECK (quantity > 0 AND quantity <= 1000000),
  unit_cost numeric NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  suggested_price numeric CHECK (suggested_price IS NULL OR suggested_price >= 0),
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','received','rejected')),
  received_quantity integer,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  reported_sold integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX supplier_deliveries_owner_idx ON public.supplier_deliveries (owner_id, status);
CREATE INDEX supplier_deliveries_supplier_idx ON public.supplier_deliveries (supplier_user_id);
CREATE INDEX supplier_deliveries_product_idx ON public.supplier_deliveries (product_id);
GRANT SELECT, INSERT, DELETE ON public.supplier_deliveries TO authenticated;
GRANT ALL ON public.supplier_deliveries TO service_role;
ALTER TABLE public.supplier_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop and stock team see deliveries" ON public.supplier_deliveries FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR supplier_user_id = auth.uid() OR public.has_team_access(auth.uid(), owner_id, 'stock', 'read'));
CREATE POLICY "Linked suppliers submit deliveries" ON public.supplier_deliveries FOR INSERT TO authenticated
  WITH CHECK (supplier_user_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.suppliers s WHERE s.id = supplier_id AND s.supplier_user_id = auth.uid() AND s.is_active));
CREATE POLICY "Suppliers cancel pending deliveries" ON public.supplier_deliveries FOR DELETE TO authenticated
  USING (supplier_user_id = auth.uid() AND status = 'pending');

CREATE OR REPLACE FUNCTION public.prepare_supplier_delivery()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT owner_id INTO NEW.owner_id FROM public.suppliers WHERE id = NEW.supplier_id;
  IF NEW.owner_id IS NULL THEN RAISE EXCEPTION 'Boutique introuvable'; END IF;
  NEW.status := 'pending'; NEW.received_quantity := NULL; NEW.product_id := NULL;
  NEW.review_note := NULL; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.reported_sold := 0;
  NEW.product_name := trim(NEW.product_name);
  RETURN NEW;
END $$;
CREATE TRIGGER prepare_supplier_delivery BEFORE INSERT ON public.supplier_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.prepare_supplier_delivery();

-- Links every pending invitation sent to the signed-in user's (confirmed) email.
CREATE OR REPLACE FUNCTION public.claim_supplier_links()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_count int;
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN RETURN 0; END IF;
  PERFORM set_config('app.supplier_link', 'on', true);
  UPDATE public.suppliers SET supplier_user_id = auth.uid(), linked_at = now()
   WHERE lower(email) = v_email AND supplier_user_id IS NULL AND owner_id <> auth.uid();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  PERFORM set_config('app.supplier_link', 'off', true);
  RETURN v_count;
END $$;

-- FIFO allocation of sales: stock already in the shop sells first, then deliveries in reception order.
CREATE OR REPLACE FUNCTION public.supplier_sales_for(p_owner uuid)
RETURNS TABLE(delivery_id uuid, sold integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH d AS (
    SELECT sd.id, sd.product_id, sd.received_quantity AS qty, sd.reviewed_at,
           coalesce(sum(sd.received_quantity) OVER (PARTITION BY sd.product_id ORDER BY sd.reviewed_at, sd.id
             ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS prior_qty
      FROM public.supplier_deliveries sd
     WHERE sd.owner_id = p_owner AND sd.status = 'received' AND sd.product_id IS NOT NULL
  ), first_in AS (
    SELECT DISTINCT ON (m.product_id) m.product_id, m.previous_stock AS base, m.created_at
      FROM public.stock_movements m
     WHERE m.user_id = p_owner AND m.reference_type = 'supplier_delivery'
       AND m.product_id IN (SELECT product_id FROM d)
     ORDER BY m.product_id, m.created_at
  ), sales AS (
    SELECT f.product_id, f.base, coalesce(sum(m.quantity), 0)::int AS sold_total
      FROM first_in f
      LEFT JOIN public.stock_movements m ON m.product_id = f.product_id AND m.user_id = p_owner
       AND m.movement_type = 'exit' AND coalesce(m.reference_type, '') <> 'inventory' AND m.created_at >= f.created_at
     GROUP BY f.product_id, f.base
  )
  SELECT d.id, greatest(0, least(d.qty, coalesce(s.sold_total, 0) - coalesce(s.base, 0) - d.prior_qty))::int
    FROM d LEFT JOIN sales s ON s.product_id = d.product_id;
$$;
REVOKE ALL ON FUNCTION public.supplier_sales_for(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_sales_for(uuid) TO service_role;

-- Shop side: sold quantity per delivery.
CREATE OR REPLACE FUNCTION public.shop_supplier_sales()
RETURNS TABLE(delivery_id uuid, sold integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.supplier_sales_for(auth.uid());
$$;

-- Supplier side: every product they deposited, per shop, with progress.
CREATE OR REPLACE FUNCTION public.my_supplier_space()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_res jsonb := '[]'::jsonb; r record;
BEGIN
  IF auth.uid() IS NULL THEN RETURN v_res; END IF;
  FOR r IN SELECT s.id, s.owner_id, s.name, s.is_active,
                  coalesce(p.company_name, 'Boutique') AS shop_name
             FROM public.suppliers s LEFT JOIN public.profiles p ON p.user_id = s.owner_id
            WHERE s.supplier_user_id = auth.uid()
            ORDER BY s.created_at
  LOOP
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'supplier_id', r.id, 'shop_name', r.shop_name, 'supplier_name', r.name, 'is_active', r.is_active,
      'deliveries', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', d.id, 'product_name', d.product_name, 'description', d.description, 'unit', d.unit,
          'quantity', d.quantity, 'unit_cost', d.unit_cost, 'suggested_price', d.suggested_price, 'currency', d.currency,
          'status', d.status, 'received_quantity', d.received_quantity, 'review_note', d.review_note,
          'reviewed_at', d.reviewed_at, 'created_at', d.created_at,
          'sold', coalesce(x.sold, 0), 'sale_price', pr.price
        ) ORDER BY d.created_at DESC)
        FROM public.supplier_deliveries d
        LEFT JOIN public.supplier_sales_for(r.owner_id) x ON x.delivery_id = d.id
        LEFT JOIN public.products pr ON pr.id = d.product_id
        WHERE d.supplier_id = r.id), '[]'::jsonb)
    ));
  END LOOP;
  RETURN v_res;
END $$;

-- Reception validated by the shop owner or a team member with stock write access.
CREATE OR REPLACE FUNCTION public.review_supplier_delivery(
  p_id uuid, p_accept boolean, p_received_qty integer DEFAULT NULL, p_sale_price numeric DEFAULT NULL,
  p_product_id uuid DEFAULT NULL, p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.supplier_deliveries; s public.suppliers; v_qty int; v_prev int; v_pid uuid; v_price numeric;
BEGIN
  SELECT * INTO d FROM public.supplier_deliveries WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Livraison introuvable'; END IF;
  IF NOT public.has_team_access(auth.uid(), d.owner_id, 'stock', 'write') THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  IF d.status <> 'pending' THEN RAISE EXCEPTION 'Cette livraison a déjà été traitée'; END IF;
  SELECT * INTO s FROM public.suppliers WHERE id = d.supplier_id;

  IF NOT coalesce(p_accept, false) THEN
    UPDATE public.supplier_deliveries SET status = 'rejected', review_note = nullif(trim(p_note), ''),
      reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now() WHERE id = p_id;
    RETURN jsonb_build_object('status', 'rejected');
  END IF;

  v_qty := coalesce(p_received_qty, d.quantity);
  IF v_qty <= 0 OR v_qty > d.quantity THEN RAISE EXCEPTION 'Quantité reçue invalide (1 à %)', d.quantity; END IF;
  IF p_sale_price IS NOT NULL AND p_sale_price < 0 THEN RAISE EXCEPTION 'Prix de vente invalide'; END IF;

  IF p_product_id IS NOT NULL THEN
    SELECT id, quantity_in_stock INTO v_pid, v_prev FROM public.products
     WHERE id = p_product_id AND user_id = d.owner_id AND deleted_at IS NULL FOR UPDATE;
    IF v_pid IS NULL THEN RAISE EXCEPTION 'Produit introuvable dans le stock'; END IF;
    UPDATE public.products SET quantity_in_stock = quantity_in_stock + v_qty,
      cost_price = CASE WHEN d.unit_cost > 0 THEN d.unit_cost ELSE cost_price END,
      price = coalesce(p_sale_price, price), supplier = s.name, updated_at = now()
     WHERE id = v_pid;
  ELSE
    v_prev := 0;
    v_price := coalesce(p_sale_price, d.suggested_price, d.unit_cost, 0);
    INSERT INTO public.products (user_id, name, description, sku, price, currency, quantity_in_stock,
      min_stock_alert, unit, is_active, cost_price, supplier)
    VALUES (d.owner_id, d.product_name, d.description, d.sku, v_price, d.currency, v_qty,
      5, coalesce(d.unit, 'pièce'), true, nullif(d.unit_cost, 0), s.name)
    RETURNING id INTO v_pid;
  END IF;

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, previous_stock, new_stock,
    reference_type, reference_id, reason)
  VALUES (d.owner_id, v_pid, 'entry', v_qty, v_prev, v_prev + v_qty, 'supplier_delivery', d.id,
    'Réception fournisseur — ' || s.name);

  UPDATE public.supplier_deliveries SET status = 'received', received_quantity = v_qty, product_id = v_pid,
    review_note = nullif(trim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
   WHERE id = p_id;
  RETURN jsonb_build_object('status', 'received', 'product_id', v_pid, 'quantity', v_qty);
END $$;

-- Rows for the daily sales summary (service role only).
CREATE TABLE public.supplier_digest_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  digest_date date NOT NULL,
  status text NOT NULL DEFAULT 'sending',
  recipient_email text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (supplier_id, digest_date)
);
GRANT ALL ON public.supplier_digest_log TO service_role;
GRANT SELECT ON public.supplier_digest_log TO authenticated;
ALTER TABLE public.supplier_digest_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners view digest log" ON public.supplier_digest_log FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.suppliers s WHERE s.id = supplier_id AND s.owner_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.supplier_digest_rows()
RETURNS TABLE(delivery_id uuid, supplier_id uuid, supplier_email text, supplier_name text, shop_name text,
  shop_phone text, shop_email text, product_name text, unit text, received integer, sold integer,
  reported integer, sale_price numeric, currency text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d.id, s.id, s.email, s.name, coalesce(p.company_name, 'Votre boutique partenaire'), p.company_phone, p.company_email,
         d.product_name, d.unit, d.received_quantity, x.sold, d.reported_sold, pr.price, coalesce(pr.currency, d.currency)
    FROM public.suppliers s
    JOIN public.supplier_deliveries d ON d.supplier_id = s.id AND d.status = 'received'
    JOIN LATERAL public.supplier_sales_for(s.owner_id) x ON x.delivery_id = d.id
    LEFT JOIN public.products pr ON pr.id = d.product_id
    LEFT JOIN public.profiles p ON p.user_id = s.owner_id
   WHERE s.is_active AND s.supplier_user_id IS NOT NULL AND x.sold > d.reported_sold;
$$;
REVOKE ALL ON FUNCTION public.supplier_digest_rows() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_digest_rows() TO service_role;
REVOKE ALL ON FUNCTION public.review_supplier_delivery(uuid, boolean, integer, numeric, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_supplier_delivery(uuid, boolean, integer, numeric, uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.claim_supplier_links() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_supplier_links() TO authenticated;
REVOKE ALL ON FUNCTION public.my_supplier_space() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_supplier_space() TO authenticated;
REVOKE ALL ON FUNCTION public.shop_supplier_sales() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shop_supplier_sales() TO authenticated;