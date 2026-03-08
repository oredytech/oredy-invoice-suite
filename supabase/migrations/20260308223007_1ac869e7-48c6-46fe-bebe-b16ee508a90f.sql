-- Add new columns to debts table for WhatsApp, email, and product/service info
ALTER TABLE public.debts 
  ADD COLUMN IF NOT EXISTS client_whatsapp text,
  ADD COLUMN IF NOT EXISTS client_email text,
  ADD COLUMN IF NOT EXISTS product_service text;

-- Create subscription_services table for predefined services
CREATE TABLE IF NOT EXISTS public.subscription_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  default_price numeric DEFAULT 0,
  default_currency text DEFAULT 'USD',
  default_frequency text DEFAULT 'monthly',
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own services" ON public.subscription_services FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own services" ON public.subscription_services FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own services" ON public.subscription_services FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own services" ON public.subscription_services FOR DELETE USING (auth.uid() = user_id);

-- Add header_layout to document_templates for header element positioning
-- Add signature_stamp_overlap for overlap control
ALTER TABLE public.document_templates
  ADD COLUMN IF NOT EXISTS header_layout text DEFAULT 'left',
  ADD COLUMN IF NOT EXISTS signature_stamp_overlap boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS signature_stamp_offset_x integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS signature_stamp_offset_y integer DEFAULT 0;