CREATE TABLE public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  user_email text,
  kind text NOT NULL CHECK (kind IN ('idea','bug','question','other')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 150),
  message text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 5000),
  page text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','done','rejected')),
  admin_reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.feedback TO authenticated;
GRANT ALL ON public.feedback TO service_role;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
CREATE INDEX feedback_user_idx ON public.feedback(user_id);
CREATE POLICY "Own or admin read feedback" ON public.feedback FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Users send feedback" ON public.feedback FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id AND status = 'new' AND admin_reply IS NULL);
CREATE POLICY "Admins update feedback" ON public.feedback FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER feedback_updated BEFORE UPDATE ON public.feedback FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();