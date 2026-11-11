import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { generateResponse, GatewayError } from 'npm:@lovable.dev/ai-gateway';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const Body = z.object({
  image: z.string().max(8_000_000).regex(/^data:image\/(jpeg|jpg|png|webp);base64,/, 'Image invalide'),
});

// Reads a product label photo and returns the product name, brand and variant printed on it.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const auth = req.headers.get('Authorization') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sb.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return json({ error: 'Non connecté' }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'Image manquante ou invalide' }, 400);

    const res = await generateResponse({
      model: 'openai/gpt-6-astra',
      instructions: "Tu lis les étiquettes et emballages de produits vendus en boutique (Afrique francophone). Recopie uniquement ce qui est réellement écrit. N'invente rien : si un élément est illisible, laisse-le vide.",
      input: [{
        role: 'user',
        content: [
          { type: 'input_text', text: "Identifie le produit sur cette photo d'étiquette. Return JSON." },
          { type: 'input_image', image_url: parsed.data.image, detail: 'auto' },
        ],
      }],
      text: { format: { type: 'json_schema', name: 'label', strict: true, schema: {
        type: 'object', additionalProperties: false,
        required: ['product_name', 'brand', 'variant', 'keywords', 'readable'],
        properties: {
          product_name: { type: 'string', description: 'Nom du produit tel qu’écrit (ex. "Huile végétale")' },
          brand: { type: 'string', description: 'Marque, vide si absente' },
          variant: { type: 'string', description: 'Contenance / taille / parfum, ex. "1L", "500 g"' },
          keywords: { type: 'array', items: { type: 'string' }, description: 'Autres mots utiles lus sur l’étiquette, 6 max' },
          readable: { type: 'boolean', description: 'false si aucune étiquette lisible' },
        },
      } } },
    } as any);

    let text = '';
    for (const item of (res as any).output || []) for (const c of item.content || []) if (c.type === 'output_text') text += c.text;
    const out = JSON.parse(text || '{}');
    return json({
      ok: true,
      readable: out.readable !== false && !!String(out.product_name || '').trim(),
      product_name: String(out.product_name || '').slice(0, 160),
      brand: String(out.brand || '').slice(0, 80),
      variant: String(out.variant || '').slice(0, 80),
      keywords: Array.isArray(out.keywords) ? out.keywords.slice(0, 6).map((k: unknown) => String(k).slice(0, 40)) : [],
    });
  } catch (e) {
    if (e instanceof GatewayError) {
      const status = (e as any).httpStatus || 502;
      const msg = status === 429 ? 'Trop de demandes, réessayez dans un instant.' : status === 402 ? 'Crédits IA épuisés.' : 'La lecture de l’étiquette a échoué.';
      console.error('ai error', (e as any).code, status, (e as any).ids);
      return json({ error: msg }, status);
    }
    console.error(e);
    return json({ error: 'La lecture de l’étiquette a échoué.' }, 500);
  }
});
