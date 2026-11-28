ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.invoice_items ADD COLUMN IF NOT EXISTS product_id uuid;
ALTER TABLE public.invoice_items ADD COLUMN IF NOT EXISTS unit_cost numeric;
CREATE INDEX IF NOT EXISTS invoice_items_product_id_idx ON public.invoice_items(product_id);
COMMENT ON COLUMN public.invoice_items.unit_cost IS 'Purchase cost in invoice currency at sale time; NULL means unknown.';