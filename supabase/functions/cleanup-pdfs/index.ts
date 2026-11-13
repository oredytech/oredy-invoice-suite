import { authenticateCronRequest } from '../_shared/cron-auth.ts'
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  // Scheduled task only: reject any caller without the scheduler credential.
  const authFailure = authenticateCronRequest(req)
  if (authFailure) return authFailure

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: expired, error } = await admin
      .from('pdf_links')
      .select('id, file_path')
      .lt('expires_at', new Date().toISOString())
      .is('deleted_at', null);

    if (error) throw error;

    let deleted = 0;
    for (const row of expired || []) {
      if (row.file_path) {
        await admin.storage.from('user-assets').remove([row.file_path]);
      }
      await admin.from('pdf_links')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', row.id);
      deleted++;
    }

    return new Response(JSON.stringify({ ok: true, deleted }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});