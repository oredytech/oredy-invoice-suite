
-- Create team_members table
CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  member_email text NOT NULL,
  member_user_id uuid,
  role text NOT NULL DEFAULT 'viewer',
  permissions jsonb NOT NULL DEFAULT '{
    "clients": "read",
    "products": "read",
    "invoices": "read",
    "templates": "none",
    "contracts": "read",
    "debts": "read",
    "subscriptions": "read",
    "reports": "read",
    "settings": "none",
    "stock": "read",
    "services": "read"
  }'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  invited_at timestamp with time zone NOT NULL DEFAULT now(),
  accepted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(owner_id, member_email)
);

-- Enable RLS
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- Security definer function to check team permissions
CREATE OR REPLACE FUNCTION public.get_team_permission(_user_id uuid, _owner_id uuid, _feature text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT permissions->>_feature
     FROM public.team_members
     WHERE member_user_id = _user_id
       AND owner_id = _owner_id
       AND is_active = true),
    'none'
  );
$$;

-- Function to check if user is owner or team member with access
CREATE OR REPLACE FUNCTION public.has_team_access(_user_id uuid, _owner_id uuid, _feature text, _min_level text DEFAULT 'read')
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    _user_id = _owner_id
    OR EXISTS (
      SELECT 1 FROM public.team_members
      WHERE member_user_id = _user_id
        AND owner_id = _owner_id
        AND is_active = true
        AND (
          (permissions->>_feature = 'write')
          OR (_min_level = 'read' AND permissions->>_feature IN ('read', 'write'))
        )
    );
$$;

-- Revoke and grant
REVOKE EXECUTE ON FUNCTION public.get_team_permission FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_team_permission TO authenticated;
REVOKE EXECUTE ON FUNCTION public.has_team_access FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_team_access TO authenticated;

-- RLS Policies for team_members
CREATE POLICY "Owners can manage their team"
ON public.team_members
FOR ALL
TO authenticated
USING (auth.uid() = owner_id)
WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Members can view their own membership"
ON public.team_members
FOR SELECT
TO authenticated
USING (member_user_id = auth.uid());

-- Trigger for updated_at
CREATE TRIGGER update_team_members_updated_at
BEFORE UPDATE ON public.team_members
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
