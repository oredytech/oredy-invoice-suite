-- Create profiles table for user data
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    company_name TEXT,
    company_website TEXT,
    company_phone TEXT,
    company_email TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles RLS policies
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- Create document templates table for customizable designs
CREATE TABLE public.document_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    document_type TEXT NOT NULL CHECK (document_type IN ('facture', 'proforma', 'recu')),
    logo_url TEXT,
    signature_url TEXT,
    primary_color TEXT DEFAULT '#0EA5E9',
    secondary_color TEXT DEFAULT '#14B8A6',
    accent_color TEXT DEFAULT '#1e3a5f',
    header_bg_color TEXT DEFAULT '#0c2d48',
    paper_format TEXT DEFAULT 'A4',
    show_curves BOOLEAN DEFAULT true,
    show_footer BOOLEAN DEFAULT true,
    footer_website TEXT,
    footer_phone TEXT,
    footer_email TEXT,
    header_title TEXT,
    custom_number_prefix TEXT DEFAULT '',
    next_invoice_number INTEGER DEFAULT 1,
    signature_size INTEGER DEFAULT 96,
    logo_size INTEGER DEFAULT 64,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on templates
ALTER TABLE public.document_templates ENABLE ROW LEVEL SECURITY;

-- Templates RLS policies
CREATE POLICY "Users can view their own templates" ON public.document_templates FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own templates" ON public.document_templates FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own templates" ON public.document_templates FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own templates" ON public.document_templates FOR DELETE USING (auth.uid() = user_id);

-- Create invoices table
CREATE TABLE public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    template_id UUID REFERENCES public.document_templates(id) ON DELETE SET NULL,
    document_type TEXT NOT NULL CHECK (document_type IN ('facture', 'proforma', 'recu')),
    invoice_number TEXT NOT NULL,
    client_name TEXT NOT NULL,
    client_website TEXT,
    client_tva TEXT,
    payment_status TEXT NOT NULL CHECK (payment_status IN ('paid', 'unpaid')),
    currency TEXT NOT NULL CHECK (currency IN ('USD', 'CDF')),
    invoice_date DATE NOT NULL,
    payment_method TEXT,
    note TEXT,
    total NUMERIC(15,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on invoices
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- Invoices RLS policies
CREATE POLICY "Users can view their own invoices" ON public.invoices FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own invoices" ON public.invoices FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own invoices" ON public.invoices FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own invoices" ON public.invoices FOR DELETE USING (auth.uid() = user_id);

-- Create invoice items table
CREATE TABLE public.invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
    designation TEXT NOT NULL,
    description TEXT,
    price_ht NUMERIC(15,2) NOT NULL DEFAULT 0,
    quantity INTEGER DEFAULT 1,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on invoice items
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

-- Invoice items RLS policies (via invoice ownership)
CREATE POLICY "Users can view their own invoice items" ON public.invoice_items 
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.invoices WHERE invoices.id = invoice_items.invoice_id AND invoices.user_id = auth.uid())
    );
CREATE POLICY "Users can insert their own invoice items" ON public.invoice_items 
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.invoices WHERE invoices.id = invoice_items.invoice_id AND invoices.user_id = auth.uid())
    );
CREATE POLICY "Users can update their own invoice items" ON public.invoice_items 
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.invoices WHERE invoices.id = invoice_items.invoice_id AND invoices.user_id = auth.uid())
    );
CREATE POLICY "Users can delete their own invoice items" ON public.invoice_items 
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.invoices WHERE invoices.id = invoice_items.invoice_id AND invoices.user_id = auth.uid())
    );

-- Create storage bucket for user uploads (logos, signatures)
INSERT INTO storage.buckets (id, name, public) VALUES ('user-assets', 'user-assets', true);

-- Storage policies for user assets
CREATE POLICY "Users can upload their own assets" ON storage.objects 
    FOR INSERT WITH CHECK (bucket_id = 'user-assets' AND auth.uid()::text = (storage.foldername(name))[1]);
    
CREATE POLICY "Users can update their own assets" ON storage.objects 
    FOR UPDATE USING (bucket_id = 'user-assets' AND auth.uid()::text = (storage.foldername(name))[1]);
    
CREATE POLICY "Users can delete their own assets" ON storage.objects 
    FOR DELETE USING (bucket_id = 'user-assets' AND auth.uid()::text = (storage.foldername(name))[1]);
    
CREATE POLICY "Assets are publicly accessible" ON storage.objects 
    FOR SELECT USING (bucket_id = 'user-assets');

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_templates_updated_at BEFORE UPDATE ON public.document_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (user_id)
    VALUES (NEW.id);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for auto-creating profiles
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();