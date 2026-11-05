import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { generateResponse, GatewayError } from 'npm:@lovable.dev/ai-gateway';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const Body = z.object({
  type: z.string().max(40).optional(), city: z.string().max(80).optional(), address: z.string().max(160).optional(),
  bedrooms: z.coerce.number().int().min(0).max(50).optional().nullable(), rent: z.coerce.number().min(0).optional(),
  currency: z.string().max(5).optional(), features: z.string().max(1200).optional(), name: z.string().max(120).optional(),
});

// Writes a clear, attractive rental listing (title + description) from the landlord's features.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const auth = req.headers.get('Authorization') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sb.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return json({ error: 'Non connecté' }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const d = parsed.data;

    const facts = [
      d.type && `Type : ${d.type}`, d.name && `Nom interne : ${d.name}`, d.city && `Ville : ${d.city}`, d.address && `Quartier/adresse : ${d.address}`,
      d.bedrooms != null && `Chambres : ${d.bedrooms}`, d.rent && `Loyer : ${d.rent} ${d.currency || ''} par mois`, d.features && `Caractéristiques : ${d.features}`,
    ].filter(Boolean).join('\n');

    const res = await generateResponse({
      model: 'openai/gpt-6-astra',
      instructions: "Tu rédiges des annonces immobilières de location en français, claires, honnêtes et attrayantes, pour un public africain francophone. N'invente aucune caractéristique absente des informations fournies. Style simple, phrases courtes.",
      input: [{ role: 'user', content: `Rédige l'annonce à partir de ces informations. Return JSON.\n\n${facts}` }],
      text: { format: { type: 'json_schema', name: 'listing', strict: true, schema: {
        type: 'object', additionalProperties: false, required: ['title', 'description'],
        properties: {
          title: { type: 'string', description: 'Titre accrocheur, 70 caractères max' },
          description: { type: 'string', description: "Description de 80 à 160 mots : accroche, points forts en liste à puces (•), conditions, invitation à postuler" },
        },
      } } },
    } as any);

    let text = '';
    for (const item of (res as any).output || []) for (const c of item.content || []) if (c.type === 'output_text') text += c.text;
    const out = JSON.parse(text || '{}');
    return json({ ok: true, title: String(out.title || ''), description: String(out.description || '') });
  } catch (e) {
    if (e instanceof GatewayError) {
      const status = (e as any).httpStatus || 502;
      const msg = status === 429 ? 'Trop de demandes, réessayez dans un instant.' : status === 402 ? 'Crédits IA épuisés.' : 'La rédaction automatique a échoué.';
      console.error('ai error', (e as any).code, status, (e as any).ids);
      return json({ error: msg }, status);
    }
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
