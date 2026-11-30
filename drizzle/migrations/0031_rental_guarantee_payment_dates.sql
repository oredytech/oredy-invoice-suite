ALTER TABLE public.tenant_rentals ADD COLUMN guarantee_months integer NOT NULL DEFAULT 0 CHECK (guarantee_months BETWEEN 0 AND 120), ADD COLUMN rent_paid_on date;
ALTER TABLE public.leases ADD COLUMN guarantee_months integer CHECK (guarantee_months BETWEEN 0 AND 120), ADD COLUMN rent_paid_on date;
COMMENT ON COLUMN public.leases.rent_paid_on IS 'Payment date anchoring the guarantee duration; not the contractual lease start.';
COMMENT ON COLUMN public.tenant_rentals.rent_paid_on IS 'Tenant-declared payment date anchoring the guarantee duration; not a confirmed electronic payment.';