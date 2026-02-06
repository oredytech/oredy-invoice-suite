-- Add is_admin_template column to document_templates table
ALTER TABLE public.document_templates 
ADD COLUMN IF NOT EXISTS is_admin_template boolean DEFAULT false;

-- Add admin_user_id to track who is the admin that created the template
ALTER TABLE public.document_templates 
ADD COLUMN IF NOT EXISTS created_by_admin_email text;

-- Create index for faster admin template queries
CREATE INDEX IF NOT EXISTS idx_document_templates_admin ON public.document_templates(is_admin_template) WHERE is_admin_template = true;

-- Update RLS policies to allow all users to view admin templates
DROP POLICY IF EXISTS "Users can view their own templates " ON public.document_templates;

CREATE POLICY "Users can view their own templates and admin templates" 
ON public.document_templates 
FOR SELECT 
USING (
  auth.uid() = user_id 
  OR is_admin_template = true
);

-- Keep other policies unchanged - only owners can modify their templates