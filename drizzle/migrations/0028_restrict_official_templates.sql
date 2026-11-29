CREATE OR REPLACE FUNCTION public.protect_admin_template()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.is_admin_template IS TRUE
     AND (TG_OP = 'INSERT' OR OLD.is_admin_template IS DISTINCT FROM TRUE)
     AND auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Seul un administrateur peut créer un modèle prêt à l''emploi';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS protect_admin_template ON public.document_templates;
CREATE TRIGGER protect_admin_template BEFORE INSERT OR UPDATE ON public.document_templates
FOR EACH ROW EXECUTE FUNCTION public.protect_admin_template();