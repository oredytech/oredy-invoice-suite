
-- Add sector column to profiles
ALTER TABLE public.profiles ADD COLUMN sector text DEFAULT NULL;

-- Add invitation columns to team_members
ALTER TABLE public.team_members ADD COLUMN invitation_token uuid DEFAULT gen_random_uuid();
ALTER TABLE public.team_members ADD COLUMN invitation_accepted boolean DEFAULT false;

-- Allow members to view team membership by email (for invitation acceptance)
CREATE POLICY "Members can view by email"
ON public.team_members
FOR SELECT
TO authenticated
USING (member_email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Allow members to update their own membership (accept invitation)
CREATE POLICY "Members can accept invitation"
ON public.team_members
FOR UPDATE
TO authenticated
USING (member_email = (SELECT email FROM auth.users WHERE id = auth.uid()))
WITH CHECK (member_email = (SELECT email FROM auth.users WHERE id = auth.uid()));
