
-- Fix contract RLS: Make policies PERMISSIVE for anon users to sign contracts

-- Drop existing restrictive policies for public access
DROP POLICY IF EXISTS "Public can view contracts for signing" ON public.contracts;
DROP POLICY IF EXISTS "Signatories can view with token" ON public.contract_signatories;
DROP POLICY IF EXISTS "Signatories can sign with token" ON public.contract_signatories;

-- Create PERMISSIVE policies for anon + authenticated to view contracts with signatories
CREATE POLICY "Public can view contracts for signing"
ON public.contracts
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.contract_signatories
    WHERE contract_signatories.contract_id = contracts.id
  )
);

-- Anon can view signatories by token
CREATE POLICY "Signatories can view with token"
ON public.contract_signatories
FOR SELECT
TO anon, authenticated
USING (signing_token IS NOT NULL);

-- Anon can sign (update) with token
CREATE POLICY "Signatories can sign with token"
ON public.contract_signatories
FOR UPDATE
TO anon, authenticated
USING (signing_token IS NOT NULL AND status = 'pending')
WITH CHECK (status = 'signed');

-- Create stock_movements table for tracking entries/exits
CREATE TABLE public.stock_movements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL DEFAULT 'entry', -- 'entry', 'exit', 'adjustment'
  quantity INTEGER NOT NULL,
  previous_stock INTEGER NOT NULL DEFAULT 0,
  new_stock INTEGER NOT NULL DEFAULT 0,
  reference_type TEXT, -- 'invoice', 'manual', 'adjustment'
  reference_id UUID, -- invoice_id or null
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own stock movements"
ON public.stock_movements FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own stock movements"
ON public.stock_movements FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Create debts table for credit sales tracking
CREATE TABLE public.debts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  paid_amount NUMERIC NOT NULL DEFAULT 0,
  remaining_amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'partial', 'paid', 'overdue'
  notes TEXT,
  notification_sent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own debts"
ON public.debts FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own debts"
ON public.debts FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own debts"
ON public.debts FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own debts"
ON public.debts FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- Add updated_at trigger for debts
CREATE TRIGGER update_debts_updated_at
  BEFORE UPDATE ON public.debts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for debts
ALTER PUBLICATION supabase_realtime ADD TABLE public.debts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stock_movements;
