CREATE TABLE public.tenant_rental_shares (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 rental_id uuid NOT NULL REFERENCES public.tenant_rentals(id) ON DELETE CASCADE UNIQUE,
 tenant_user_id uuid NOT NULL,
 tenant_name text NOT NULL,
 public_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
 enabled boolean NOT NULL DEFAULT true,
 claimant_user_id uuid,
 claimant_email text,
 status text NOT NULL DEFAULT 'available',
 property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
 lease_id uuid REFERENCES public.leases(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_rental_shares TO authenticated;
GRANT ALL ON public.tenant_rental_shares TO service_role;
ALTER TABLE public.tenant_rental_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_reads_rental_share ON public.tenant_rental_shares FOR SELECT TO authenticated USING (tenant_user_id = (select auth.uid()));
CREATE INDEX tenant_rental_shares_tenant_idx ON public.tenant_rental_shares(tenant_user_id,created_at DESC);
CREATE INDEX tenant_rental_shares_claimant_idx ON public.tenant_rental_shares(claimant_user_id);
CREATE INDEX tenant_rental_shares_property_idx ON public.tenant_rental_shares(property_id);
CREATE INDEX tenant_rental_shares_lease_idx ON public.tenant_rental_shares(lease_id);
CREATE FUNCTION public.create_tenant_rental_share(p_rental_id uuid,p_tenant_name text,p_rotate boolean DEFAULT false) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_token uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM tenant_rentals WHERE id=p_rental_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Location non autorisée'; END IF;
 IF length(trim(p_tenant_name))<2 OR length(trim(p_tenant_name))>120 THEN RAISE EXCEPTION 'Nom du locataire requis'; END IF;
 INSERT INTO tenant_rental_shares(rental_id,tenant_user_id,tenant_name) VALUES(p_rental_id,auth.uid(),trim(p_tenant_name))
 ON CONFLICT(rental_id) DO UPDATE SET tenant_name=EXCLUDED.tenant_name,enabled=true,
 public_token=CASE WHEN p_rotate THEN gen_random_uuid() ELSE tenant_rental_shares.public_token END,
 claimant_user_id=CASE WHEN p_rotate AND tenant_rental_shares.status<>'accepted' THEN NULL ELSE tenant_rental_shares.claimant_user_id END,
 claimant_email=CASE WHEN p_rotate AND tenant_rental_shares.status<>'accepted' THEN NULL ELSE tenant_rental_shares.claimant_email END,
 status=CASE WHEN p_rotate AND tenant_rental_shares.status<>'accepted' THEN 'available' ELSE tenant_rental_shares.status END
 RETURNING public_token INTO v_token;
 RETURN v_token;
END $$;
CREATE FUNCTION public.get_tenant_rental_share(p_token uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE s tenant_rental_shares; r tenant_rentals; v_payments jsonb;
BEGIN
 SELECT * INTO s FROM tenant_rental_shares WHERE public_token=p_token AND enabled;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO r FROM tenant_rentals WHERE id=s.rental_id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('period',p->>'period','amount',p->'amount','currency',p->>'currency','paid_at',p->>'paid_at','method',p->>'method')),'[]'::jsonb) INTO v_payments FROM jsonb_array_elements(coalesce(r.payments,'[]'::jsonb)) p;
 RETURN jsonb_build_object('tenant_name',s.tenant_name,'name',r.name,'address',r.address,'landlord_name',r.landlord_name,'landlord_phone',r.landlord_phone,'landlord_email',r.landlord_email,'rent_amount',r.rent_amount,'currency',r.currency,'due_day',r.due_day,'start_date',r.start_date,'end_date',r.end_date,'guarantee_months',r.guarantee_months,'rent_paid_on',r.rent_paid_on,'notes',r.notes,'payments',v_payments,'status',s.status,'is_claimant',coalesce(s.claimant_user_id=auth.uid(),false),'is_tenant',coalesce(s.tenant_user_id=auth.uid(),false));
END $$;
CREATE FUNCTION public.request_tenant_rental_claim(p_token uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s tenant_rental_shares; v_email text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connectez-vous pour demander le rattachement'; END IF;
 SELECT email INTO v_email FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL;
 IF v_email IS NULL THEN RAISE EXCEPTION 'Confirmez votre email avant de demander le rattachement'; END IF;
 SELECT * INTO s FROM tenant_rental_shares WHERE public_token=p_token AND enabled FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Lien indisponible'; END IF;
 IF s.tenant_user_id=auth.uid() THEN RAISE EXCEPTION 'Le locataire ne peut pas récupérer sa propre location comme bailleur'; END IF;
 IF s.status='accepted' THEN IF s.claimant_user_id=auth.uid() THEN RETURN 'accepted'; ELSE RAISE EXCEPTION 'Location déjà rattachée'; END IF; END IF;
 IF s.claimant_user_id IS NOT NULL AND s.claimant_user_id<>auth.uid() THEN RAISE EXCEPTION 'Une demande attend déjà la validation du locataire'; END IF;
 UPDATE tenant_rental_shares SET claimant_user_id=auth.uid(),claimant_email=v_email,status='pending' WHERE id=s.id;
 RETURN 'pending';
END $$;
CREATE FUNCTION public.review_tenant_rental_claim(p_share_id uuid,p_accept boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s tenant_rental_shares; r tenant_rentals; v_property uuid; v_lease uuid;
BEGIN
 SELECT * INTO s FROM tenant_rental_shares WHERE id=p_share_id AND tenant_user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Demande non autorisée'; END IF;
 IF s.status='accepted' THEN RETURN jsonb_build_object('property_id',s.property_id,'lease_id',s.lease_id); END IF;
 IF s.status<>'pending' OR s.claimant_user_id IS NULL OR NOT s.enabled THEN RAISE EXCEPTION 'Aucune demande à valider'; END IF;
 IF NOT p_accept THEN UPDATE tenant_rental_shares SET status='available',claimant_user_id=NULL,claimant_email=NULL,public_token=gen_random_uuid(),enabled=false WHERE id=s.id; RETURN jsonb_build_object('rejected',true); END IF;
 SELECT * INTO r FROM tenant_rentals WHERE id=s.rental_id FOR SHARE;
 INSERT INTO properties(user_id,name,address,description,default_rent,currency,contact_phone,is_listed) VALUES(s.claimant_user_id,r.name,r.address,'Logement partagé par le locataire',r.rent_amount,r.currency,r.landlord_phone,false) RETURNING id INTO v_property;
 INSERT INTO leases(user_id,property_id,tenant_name,tenant_user_id,rent_amount,currency,due_day,start_date,end_date,auto_renew,deposit_amount,deposit_status,guarantee_months,rent_paid_on,terms)
 VALUES(s.claimant_user_id,v_property,s.tenant_name,s.tenant_user_id,r.rent_amount,r.currency,r.due_day,r.start_date,r.end_date,false,r.rent_amount*coalesce(r.guarantee_months,0),'pending',r.guarantee_months,r.rent_paid_on,'Location partagée par le locataire. Les paiements déclarés doivent être vérifiés par le bailleur ; aucune recette n’a été créée automatiquement.') RETURNING id INTO v_lease;
 UPDATE tenant_rental_shares SET status='accepted',property_id=v_property,lease_id=v_lease WHERE id=s.id;
 RETURN jsonb_build_object('property_id',v_property,'lease_id',v_lease);
END $$;
CREATE FUNCTION public.disable_tenant_rental_share(p_rental_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non autorisé'; END IF;
 UPDATE tenant_rental_shares SET enabled=false,public_token=gen_random_uuid(),claimant_user_id=CASE WHEN status='accepted' THEN claimant_user_id ELSE NULL END,claimant_email=CASE WHEN status='accepted' THEN claimant_email ELSE NULL END,status=CASE WHEN status='accepted' THEN status ELSE 'available' END WHERE rental_id=p_rental_id AND tenant_user_id=auth.uid();
END $$;
REVOKE ALL ON FUNCTION public.create_tenant_rental_share(uuid,text,boolean),public.request_tenant_rental_claim(uuid),public.review_tenant_rental_claim(uuid,boolean),public.disable_tenant_rental_share(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_tenant_rental_share(uuid,text,boolean),public.request_tenant_rental_claim(uuid),public.review_tenant_rental_claim(uuid,boolean),public.disable_tenant_rental_share(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.get_tenant_rental_share(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_tenant_rental_share(uuid) TO anon,authenticated;