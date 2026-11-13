ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS advance_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_advance_amount_nonnegative CHECK (advance_amount >= 0);
COMMENT ON COLUMN public.invoices.advance_amount IS 'Advance (deposit) already paid by the client; balance due = total - advance_amount';