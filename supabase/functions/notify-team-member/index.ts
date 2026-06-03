import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!supabaseUrl || !serviceRoleKey || !anonKey) throw new Error('Configuration backend email manquante')

    const body = await req.json().catch(() => ({}))
    const memberEmail = String(body.memberEmail || '').trim().toLowerCase()
    const memberId = body.memberId ? String(body.memberId) : null
    const loginUrl = String(body.loginUrl || new URL(req.url).origin)
    if (!memberEmail || !memberEmail.includes('@')) {
      return new Response(JSON.stringify({ error: 'Email membre invalide' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const authHeader = req.headers.get('Authorization') || ''
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userError } = await userClient.auth.getUser()
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: 'Session requise' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey)
    let query = serviceClient
      .from('team_members')
      .select('id, owner_id, member_email, role')
      .eq('owner_id', userData.user.id)
      .eq('member_email', memberEmail)
      .limit(1)
      .maybeSingle()
    if (memberId) query = query.eq('id', memberId)
    const { data: member, error: memberError } = await query
    if (memberError) throw memberError
    if (!member) {
      return new Response(JSON.stringify({ error: 'Membre introuvable dans votre équipe' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const redirectTo = loginUrl.includes('/login') ? loginUrl : `${loginUrl.replace(/\/$/, '')}/login`
    const invite = await serviceClient.auth.admin.inviteUserByEmail(member.member_email, { redirectTo })
    if (invite.error) {
      const otp = await serviceClient.auth.signInWithOtp({
        email: member.member_email,
        options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
      })
      if (otp.error) throw otp.error
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('notify-team-member error:', error)
    return new Response(JSON.stringify({ error: error.message || 'Erreur email équipe' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})