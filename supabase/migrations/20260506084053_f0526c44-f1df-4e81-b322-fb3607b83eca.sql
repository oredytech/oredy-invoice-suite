ALTER TABLE public.expenses ALTER COLUMN invoice_id DROP NOT NULL;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS expense_type text NOT NULL DEFAULT 'invoice';