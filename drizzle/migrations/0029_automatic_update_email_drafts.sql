CREATE TABLE public.admin_update_draft_registry (
 release_id text PRIMARY KEY CHECK (length(release_id) BETWEEN 1 AND 150),
 draft_id uuid REFERENCES public.admin_email_drafts(id) ON DELETE SET NULL,
 registered_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_update_draft_registry TO authenticated;
GRANT ALL ON public.admin_update_draft_registry TO service_role;
ALTER TABLE public.admin_update_draft_registry ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read update draft registry" ON public.admin_update_draft_registry FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE FUNCTION public.ensure_update_email_draft(p_release_id text, p_subject text, p_html text, p_guide_url text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_draft_id uuid; v_claimed text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Accès administrateur requis' USING ERRCODE = '42501'; END IF;
 IF p_release_id IS NULL OR length(p_release_id) NOT BETWEEN 1 AND 150 OR p_subject IS NULL OR length(p_subject) NOT BETWEEN 3 AND 200 OR p_html IS NULL OR length(p_html) NOT BETWEEN 10 AND 50000 OR p_guide_url IS NULL OR p_guide_url !~ '^https://[^/]+/guide(#[a-z0-9-]+)?$' THEN RAISE EXCEPTION 'Mise à jour invalide' USING ERRCODE = '22023'; END IF;
 INSERT INTO public.admin_update_draft_registry(release_id) VALUES (p_release_id) ON CONFLICT (release_id) DO NOTHING RETURNING release_id INTO v_claimed;
 IF v_claimed IS NULL THEN SELECT draft_id INTO v_draft_id FROM public.admin_update_draft_registry WHERE release_id = p_release_id; RETURN v_draft_id; END IF;
 INSERT INTO public.admin_email_drafts(created_by, subject, html, cta_label, cta_url) VALUES (auth.uid(), p_subject, p_html, 'Consulter le guide', p_guide_url) RETURNING id INTO v_draft_id;
 UPDATE public.admin_update_draft_registry SET draft_id = v_draft_id WHERE release_id = p_release_id;
 RETURN v_draft_id;
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_update_email_draft(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_update_email_draft(text, text, text, text) TO authenticated;
COMMENT ON TABLE public.admin_update_draft_registry IS 'Idempotent registration of app update drafts; retained after draft deletion to prevent recreation.';