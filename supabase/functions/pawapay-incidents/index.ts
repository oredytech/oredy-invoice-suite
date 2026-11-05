import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const decode = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&amp;nbsp;/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const tag = (x: string, t: string) => x.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1]?.trim() || '';

// Proxy of the public pawaPay status RSS (source: https://status.pawapay.io).
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const r = await fetch('https://status.pawapay.io/history.rss');
    if (!r.ok) return json({ ok: false, error: `HTTP ${r.status}` });
    const xml = await r.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 30).map(([, it]) => {
      const html = decode(tag(it, 'description'));
      const text = html.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/[ \t]+/g, ' ').trim();
      const status = text.match(/\b(Resolved|Completed|Monitoring|Identified|Investigating|Update|In progress|Verifying|Scheduled)\b/)?.[1] || '';
      return {
        title: decode(tag(it, 'title')),
        link: tag(it, 'link'),
        date: tag(it, 'pubDate'),
        end: tag(it, 'maintenanceEndDate') || null,
        status,
        summary: text.slice(0, 400),
      };
    });
    return json({ ok: true, source: 'https://status.pawapay.io', items });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
});
