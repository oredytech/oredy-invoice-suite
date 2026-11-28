CREATE TABLE public.admin_email_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  subject text NOT NULL DEFAULT '',
  html text NOT NULL DEFAULT '',
  cta_label text NOT NULL DEFAULT '',
  cta_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_email_drafts TO authenticated;
GRANT ALL ON public.admin_email_drafts TO service_role;
ALTER TABLE public.admin_email_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage email drafts" ON public.admin_email_drafts FOR ALL TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER admin_email_drafts_updated BEFORE UPDATE ON public.admin_email_drafts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();