import { authenticateCronRequest } from '../_shared/cron-auth.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }
  // Scheduled task only: reject any caller without the scheduler credential.
  const authFailure = authenticateCronRequest(req)
  if (authFailure) return authFailure

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const cutoff = thirtyDaysAgo.toISOString()

    const tables = ['invoices', 'clients', 'products', 'contracts', 'debts']
    const results: Record<string, number> = {}

    for (const table of tables) {
      const { data, error } = await supabase
        .from(table)
        .delete()
        .lt('deleted_at', cutoff)
        .not('deleted_at', 'is', null)
        .select('id')

      if (error) {
        console.error(`Error cleaning ${table}:`, error.message)
        results[table] = -1
      } else {
        results[table] = data?.length || 0
      }
    }

    console.log('Trash cleanup results:', results)

    return new Response(JSON.stringify({ success: true, deleted: results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Cleanup error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
