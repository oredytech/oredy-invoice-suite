ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS usage_modes text[];
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS is_listed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS bedrooms integer,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS available_from date;

CREATE TABLE public.rental_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  applicant_id uuid NOT NULL,
  applicant_name text NOT NULL,
  applicant_email text NOT NULL,
  applicant_phone text,
  message text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (property_id, applicant_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rental_applications TO authenticated;
GRANT ALL ON public.rental_applications TO service_role;
ALTER TABLE public.rental_applications ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_application_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT user_id INTO NEW.owner_id FROM public.properties WHERE id = NEW.property_id AND is_listed = true;
  IF NEW.owner_id IS NULL THEN RAISE EXCEPTION 'Ce logement n''est pas disponible'; END IF;
  IF NEW.owner_id = auth.uid() THEN RAISE EXCEPTION 'Vous ne pouvez pas postuler à votre propre logement'; END IF;
  NEW.applicant_id := auth.uid();
  NEW.status := 'pending';
  RETURN NEW;
END $$;
CREATE TRIGGER trg_application_owner BEFORE INSERT ON public.rental_applications FOR EACH ROW EXECUTE FUNCTION public.set_application_owner();

CREATE OR REPLACE FUNCTION public.protect_application() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.owner_id := OLD.owner_id; NEW.applicant_id := OLD.applicant_id; NEW.property_id := OLD.property_id;
  IF auth.uid() = OLD.applicant_id AND auth.uid() <> OLD.owner_id THEN
    IF NEW.status NOT IN ('pending','withdrawn') THEN NEW.status := OLD.status; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER trg_application_protect BEFORE UPDATE ON public.rental_applications FOR EACH ROW EXECUTE FUNCTION public.protect_application();

CREATE POLICY "Applicant or owner read" ON public.rental_applications FOR SELECT TO authenticated USING (auth.uid() = applicant_id OR auth.uid() = owner_id);
CREATE POLICY "Applicant insert" ON public.rental_applications FOR INSERT TO authenticated WITH CHECK (auth.uid() = applicant_id);
CREATE POLICY "Applicant or owner update" ON public.rental_applications FOR UPDATE TO authenticated USING (auth.uid() = applicant_id OR auth.uid() = owner_id);
CREATE POLICY "Applicant delete" ON public.rental_applications FOR DELETE TO authenticated USING (auth.uid() = applicant_id);

CREATE OR REPLACE FUNCTION public.get_public_listings() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'property_type', p.property_type, 'city', p.city, 'address', p.address,
    'description', p.description, 'rent', p.default_rent, 'currency', p.currency, 'photos', p.photos,
    'bedrooms', p.bedrooms, 'available_from', p.available_from,
    'landlord', COALESCE(pr.company_name, 'Bailleur FACELECT')
  ) ORDER BY p.updated_at DESC), '[]'::jsonb)
  FROM public.properties p LEFT JOIN public.profiles pr ON pr.user_id = p.user_id
  WHERE p.is_listed = true;
$$;
GRANT EXECUTE ON FUNCTION public.get_public_listings() TO anon, authenticated;