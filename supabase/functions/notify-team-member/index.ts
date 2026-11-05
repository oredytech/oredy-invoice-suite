import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend'
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

const ROLE_LABEL: Record<string, string> = { admin: 'Administrateur', manager: 'Gestionnaire', editor: 'Éditeur', viewer: 'Lecteur', member: 'Membre' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) throw new Error('Configuration email manquante')
    const site = (Deno.env.get('PUBLIC_SITE_URL') || 'https://facelect.com').replace(/\/$/, '')

    const body = await req.json().catch(() => ({}))
    const memberEmail = String(body.memberEmail || '').trim().toLowerCase()
    const memberId = body.memberId ? String(body.memberId) : null
    if (!memberEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(memberEmail)) return json({ error: 'Email membre invalide' }, 400)

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } })
    const { data: userData, error: userError } = await userClient.auth.getUser()
    if (userError || !userData.user) return json({ error: 'Session requise' }, 401)

    const admin = createClient(supabaseUrl, serviceRoleKey)
    let q = admin.from('team_members').select('id, owner_id, member_email, role').eq('owner_id', userData.user.id).eq('member_email', memberEmail)
    if (memberId) q = q.eq('id', memberId)
    const { data: member, error: memberError } = await q.limit(1).maybeSingle()
    if (memberError) throw memberError
    if (!member) return json({ error: 'Membre introuvable dans votre équipe' }, 404)

    const { data: prof } = await admin.from('profiles').select('company_name').eq('user_id', userData.user.id).maybeSingle()
    const company = (prof as any)?.company_name || userData.user.email || 'FACELECT'

    // Lien de connexion signé, sans email automatique (l'email part de facelect.com)
    let link = await admin.auth.admin.generateLink({ type: 'invite', email: member.member_email })
    let type = 'invite'
    if (link.error) {
      link = await admin.auth.admin.generateLink({ type: 'magiclink', email: member.member_email })
      type = 'magiclink'
    }
    if (link.error || !link.data?.properties?.hashed_token) throw link.error || new Error('Lien impossible à générer')
    const accessUrl = `${site}/acces?token_hash=${encodeURIComponent(link.data.properties.hashed_token)}&type=${type}`

    const role = ROLE_LABEL[member.role] || member.role
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111;background:#fff;padding:24px">
      <h2 style="color:#0e7490;margin:0 0 12px">Bienvenue dans l'équipe ${esc(company)}</h2>
      <p>Bonjour,</p>
      <p><strong>${esc(company)}</strong> vous a ajouté à son équipe sur FACELECT en tant que <strong>${esc(role)}</strong>.</p>
      <p>Cliquez sur le bouton ci-dessous pour accéder à votre espace et choisir votre mot de passe.</p>
      <p style="text-align:center;margin:28px 0"><a href="${accessUrl}" style="background:linear-gradient(90deg,#0284c7,#10b981);background-color:#0891b2;color:#fff;padding:13px 26px;border-radius:12px;text-decoration:none;font-weight:bold">Se connecter à FACELECT</a></p>
      <p style="font-size:13px;color:#555">Ce lien est personnel et expire dans 24 heures. Ensuite, connectez-vous sur <a href="${site}/login">${site.replace(/^https?:\/\//, '')}/login</a> avec votre email et votre mot de passe.</p>
    </div>`

    const r = await fetch(`${GATEWAY_URL}/emails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${LOVABLE_API_KEY}`, 'X-Connection-Api-Key': RESEND_API_KEY },
      body: JSON.stringify({ from: 'FACELECT <no-reply@facelect.com>', to: [member.member_email], subject: `${company} vous invite sur FACELECT`, html }),
    })
    if (!r.ok) {
      const t = await r.text()
      console.error(`Resend ${r.status}: ${t}`)
      return json({ error: 'Envoi de l’email impossible', status: r.status, details: t }, 502)
    }
    return json({ success: true })
  } catch (error) {
    console.error('notify-team-member error:', error)
    return json({ error: (error as Error).message || 'Erreur email équipe' }, 500)
  }
})
