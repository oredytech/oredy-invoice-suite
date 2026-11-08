CREATE TABLE public.team_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_roles_name_not_blank CHECK (length(btrim(name)) > 0)
);
CREATE UNIQUE INDEX team_roles_owner_name_key ON public.team_roles (owner_id, lower(btrim(name)));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_roles TO authenticated;
GRANT ALL ON public.team_roles TO service_role;
ALTER TABLE public.team_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage their team roles" ON public.team_roles
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE TRIGGER update_team_roles_updated_at BEFORE UPDATE ON public.team_roles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.team_members ADD COLUMN role_id uuid REFERENCES public.team_roles(id) ON DELETE SET NULL;

-- Members keep the rights of their category; members cannot change their own rights.
CREATE OR REPLACE FUNCTION public.apply_team_member_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.team_roles%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' AND auth.uid() IS NOT NULL AND auth.uid() <> OLD.owner_id THEN
    NEW.owner_id := OLD.owner_id;
    NEW.role := OLD.role;
    NEW.role_id := OLD.role_id;
    NEW.permissions := OLD.permissions;
    NEW.is_active := OLD.is_active;
    NEW.member_email := OLD.member_email;
  END IF;
  IF NEW.role_id IS NOT NULL THEN
    SELECT * INTO r FROM public.team_roles WHERE id = NEW.role_id AND owner_id = NEW.owner_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Catégorie de rôle introuvable'; END IF;
    NEW.permissions := r.permissions;
    NEW.role := r.name;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER apply_team_member_role BEFORE INSERT OR UPDATE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.apply_team_member_role();

CREATE OR REPLACE FUNCTION public.propagate_team_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.team_members SET permissions = NEW.permissions, role = NEW.name
  WHERE role_id = NEW.id AND owner_id = NEW.owner_id;
  RETURN NEW;
END $$;
CREATE TRIGGER propagate_team_role AFTER UPDATE OF permissions, name ON public.team_roles
  FOR EACH ROW EXECUTE FUNCTION public.propagate_team_role();
REVOKE EXECUTE ON FUNCTION public.apply_team_member_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.propagate_team_role() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.recurring_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  category text,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  due_day integer NOT NULL DEFAULT 1,
  start_month text NOT NULL,
  end_month text,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recurring_expenses_amount_positive CHECK (amount >= 0),
  CONSTRAINT recurring_expenses_due_day CHECK (due_day BETWEEN 1 AND 31),
  CONSTRAINT recurring_expenses_start_month CHECK (start_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  CONSTRAINT recurring_expenses_end_month CHECK (end_month IS NULL OR (end_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND end_month >= start_month))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recurring_expenses TO authenticated;
GRANT ALL ON public.recurring_expenses TO service_role;
ALTER TABLE public.recurring_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their fixed charges" ON public.recurring_expenses
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER update_recurring_expenses_updated_at BEFORE UPDATE ON public.recurring_expenses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.expenses ADD COLUMN recurring_expense_id uuid REFERENCES public.recurring_expenses(id) ON DELETE SET NULL;
ALTER TABLE public.expenses ADD COLUMN period text;
CREATE UNIQUE INDEX expenses_recurring_period_key ON public.expenses (recurring_expense_id, period) WHERE recurring_expense_id IS NOT NULL;

ALTER TABLE public.products ADD COLUMN cost_price numeric;
ALTER TABLE public.products ADD COLUMN supplier text;