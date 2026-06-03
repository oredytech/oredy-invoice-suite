GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;

UPDATE public.team_members
SET is_active = true,
    invitation_accepted = true,
    accepted_at = COALESCE(accepted_at, now()),
    updated_at = now()
WHERE is_active IS DISTINCT FROM true
   OR invitation_accepted IS DISTINCT FROM true;

DROP POLICY IF EXISTS "Members can view their own membership" ON public.team_members;
DROP POLICY IF EXISTS "Members can view by email" ON public.team_members;

CREATE POLICY "Members can view their membership by user or email"
ON public.team_members
FOR SELECT
TO authenticated
USING (
  member_user_id = auth.uid()
  OR lower(member_email) = lower((auth.jwt() ->> 'email'))
);