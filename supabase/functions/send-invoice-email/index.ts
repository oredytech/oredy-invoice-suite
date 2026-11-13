// Retired public endpoint: invoice emails are now sent only from trusted server code
// (payment confirmation and scheduled reminders) through ../_shared/invoiceEmail.ts.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

Deno.serve((req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  return new Response(JSON.stringify({ error: 'gone' }), {
    status: 410, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
