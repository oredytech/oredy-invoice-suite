ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_code text UNIQUE, ADD COLUMN IF NOT EXISTS referred_by uuid;
UPDATE public.profiles SET referral_code = upper(substr(md5(user_id::text),1,8)) WHERE referral_code IS NULL;
CREATE OR REPLACE FUNCTION public.set_referral_code() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN IF NEW.referral_code IS NULL THEN NEW.referral_code := upper(substr(md5(NEW.user_id::text),1,8)); END IF; RETURN NEW; END $$;
DROP TRIGGER IF EXISTS trg_set_referral_code ON public.profiles;
CREATE TRIGGER trg_set_referral_code BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_referral_code();
CREATE OR REPLACE FUNCTION public.apply_referral(p_code text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_ref uuid;
BEGIN
  SELECT user_id INTO v_ref FROM profiles WHERE referral_code = upper(p_code);
  IF v_ref IS NULL OR v_ref = auth.uid() THEN RETURN false; END IF;
  UPDATE profiles SET referred_by = v_ref WHERE user_id = auth.uid() AND referred_by IS NULL;
  RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION public.my_referral_stats() RETURNS TABLE(code text, total bigint, active bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT (SELECT referral_code FROM profiles WHERE user_id = auth.uid()),
         (SELECT count(*) FROM profiles WHERE referred_by = auth.uid()),
         (SELECT count(*) FROM profiles p WHERE p.referred_by = auth.uid() AND EXISTS (SELECT 1 FROM invoices i WHERE i.user_id = p.user_id));
$$;
REVOKE EXECUTE ON FUNCTION public.apply_referral(text), public.my_referral_stats() FROM anon;
GRANT EXECUTE ON FUNCTION public.apply_referral(text), public.my_referral_stats() TO authenticated;