
-- Restrict public insert to only submissions with valid open forms
DROP POLICY "Public can submit" ON public.enrollment_submissions;
CREATE POLICY "Public can submit to open forms" ON public.enrollment_submissions
  FOR INSERT TO anon
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.enrollment_form_config
      WHERE id = form_config_id AND is_open = true
    )
  );
