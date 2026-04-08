
-- Students table with full student + parent info
CREATE TABLE public.students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  matricule TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  date_of_birth DATE,
  gender TEXT,
  photo_url TEXT,
  address TEXT,
  city TEXT,
  previous_school TEXT,
  health_info TEXT,
  -- Parent/guardian info
  parent_name TEXT NOT NULL,
  parent_phone TEXT,
  parent_email TEXT,
  parent_address TEXT,
  parent_profession TEXT,
  parent_relationship TEXT DEFAULT 'parent',
  -- School info
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  school_year_id UUID REFERENCES public.school_years(id) ON DELETE SET NULL,
  enrollment_date DATE DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, matricule)
);

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own students" ON public.students
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-generate matricule
CREATE OR REPLACE FUNCTION public.generate_student_matricule(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  next_num INT;
  matricule TEXT;
BEGIN
  SELECT COALESCE(MAX(
    CASE WHEN matricule ~ '^\d+$' THEN matricule::INT ELSE 0 END
  ), 0) + 1
  INTO next_num
  FROM public.students
  WHERE user_id = p_user_id;
  
  matricule := 'E' || LPAD(next_num::TEXT, 5, '0');
  RETURN matricule;
END;
$$;

-- Enrollment form configuration per school
CREATE TABLE public.enrollment_form_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  school_slug TEXT NOT NULL,
  school_name TEXT NOT NULL,
  school_logo_url TEXT,
  welcome_message TEXT,
  required_fields JSONB NOT NULL DEFAULT '["first_name","last_name","parent_name","parent_phone"]'::jsonb,
  required_documents JSONB DEFAULT '[]'::jsonb,
  admission_conditions TEXT,
  is_open BOOLEAN NOT NULL DEFAULT true,
  max_enrollments INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(school_slug)
);

ALTER TABLE public.enrollment_form_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own form config" ON public.enrollment_form_config
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Public can read open forms" ON public.enrollment_form_config
  FOR SELECT TO anon
  USING (is_open = true);

CREATE TRIGGER update_enrollment_form_config_updated_at
  BEFORE UPDATE ON public.enrollment_form_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Public enrollment submissions
CREATE TABLE public.enrollment_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  form_config_id UUID NOT NULL REFERENCES public.enrollment_form_config(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL,
  student_data JSONB NOT NULL,
  documents JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_at TIMESTAMPTZ,
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.enrollment_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages submissions" ON public.enrollment_submissions
  FOR ALL TO authenticated
  USING (auth.uid() = owner_user_id)
  WITH CHECK (auth.uid() = owner_user_id);

CREATE POLICY "Public can submit" ON public.enrollment_submissions
  FOR INSERT TO anon
  WITH CHECK (true);

CREATE TRIGGER update_enrollment_submissions_updated_at
  BEFORE UPDATE ON public.enrollment_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
