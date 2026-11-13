import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const token = url.searchParams.get('t') || url.pathname.split('/').pop();
    if (!token) {
      return new Response(JSON.stringify({ error: 'missing token' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: row, error } = await admin
      .from('pdf_links')
      .select('*')
      .eq('token', token)
      .is('deleted_at', null)
      .maybeSingle();

    if (error || !row) {
      return new Response(JSON.stringify({ error: 'not_found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (new Date(row.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: 'expired' }), {
        status: 410, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Increment download counter (best-effort)
    admin.from('pdf_links').update({
      downloads: (row.downloads || 0) + 1,
      last_downloaded_at: new Date().toISOString(),
    }).eq('id', row.id).then(() => {});

    // Never trust the stored URL: rebuild it from the file path inside the documents bucket.
    const path = String(row.file_path || '');
    if (!path || path.includes('..') || path.startsWith('/') || !path.startsWith(`${row.user_id}/`)) {
      return new Response(JSON.stringify({ error: 'not_found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { data: pub } = admin.storage.from('user-assets').getPublicUrl(path);
    return new Response(JSON.stringify({ url: pub.publicUrl, fileName: row.invoice_number || 'document' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('pdf-redirect error', e);
    return new Response(JSON.stringify({ error: 'server_error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});