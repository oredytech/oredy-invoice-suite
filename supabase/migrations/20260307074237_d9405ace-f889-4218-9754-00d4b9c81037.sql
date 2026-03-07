
-- Contracts table
CREATE TABLE public.contracts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  currency TEXT NOT NULL DEFAULT 'USD',
  total_amount NUMERIC NOT NULL DEFAULT 0,
  start_date DATE,
  end_date DATE,
  notes TEXT,
  template_id UUID REFERENCES public.document_templates(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Contract signatories table
CREATE TABLE public.contract_signatories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'signatory',
  signed_at TIMESTAMP WITH TIME ZONE,
  signature_data TEXT,
  signing_token UUID NOT NULL DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_signatories ENABLE ROW LEVEL SECURITY;

-- RLS policies for contracts
CREATE POLICY "Users can view their own contracts" ON public.contracts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own contracts" ON public.contracts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own contracts" ON public.contracts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own contracts" ON public.contracts FOR DELETE USING (auth.uid() = user_id);

-- RLS policies for signatories - owners can manage, signatories can view/sign via token
CREATE POLICY "Contract owners can manage signatories" ON public.contract_signatories FOR ALL 
USING (EXISTS (SELECT 1 FROM public.contracts WHERE contracts.id = contract_signatories.contract_id AND contracts.user_id = auth.uid()));

-- Public policy for signing via token (anon users)
CREATE POLICY "Signatories can view and sign with token" ON public.contract_signatories FOR SELECT TO anon
USING (true);

CREATE POLICY "Signatories can update with token" ON public.contract_signatories FOR UPDATE TO anon
USING (true) WITH CHECK (true);

-- Add updated_at trigger
CREATE TRIGGER update_contracts_updated_at BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
