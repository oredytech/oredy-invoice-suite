import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Find subscriptions due within the next 7 days
    const today = new Date();
    const sevenDaysLater = new Date();
    sevenDaysLater.setDate(today.getDate() + 7);

    const todayStr = today.toISOString().split("T")[0];
    const sevenDaysStr = sevenDaysLater.toISOString().split("T")[0];

    const { data: dueSubs, error: subError } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("is_active", true)
      .gte("next_due_date", todayStr)
      .lte("next_due_date", sevenDaysStr);

    if (subError) throw subError;

    if (!dueSubs || dueSubs.length === 0) {
      return new Response(
        JSON.stringify({ message: "No subscriptions due within 7 days", count: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results: { clientName: string; serviceName: string; dueDate: string; email?: string }[] = [];

    for (const sub of dueSubs) {
      // Get client email if client_id exists
      let clientEmail: string | null = null;
      if (sub.client_id) {
        const { data: client } = await supabase
          .from("clients")
          .select("email, name")
          .eq("id", sub.client_id)
          .single();
        clientEmail = client?.email || null;
      }

      // Get company name from user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("company_name")
        .eq("user_id", sub.user_id)
        .single();

      const companyName = profile?.company_name || "Notre entreprise";
      const freqLabels: Record<string, string> = {
        weekly: "hebdomadaire",
        monthly: "mensuel",
        quarterly: "trimestriel",
        yearly: "annuel",
      };
      const freqLabel = freqLabels[sub.frequency] || sub.frequency;
      const dueDate = new Date(sub.next_due_date).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      // Build renewal link (pointing to the app's payment page)
      const renewalLink = `${supabaseUrl.replace('.supabase.co', '.lovable.app')}/renew/${sub.id}`;

      const emailBody = `Cher client de "${companyName}",

Votre abonnement ${freqLabel} "${sub.service_name}" arrive à sa fin en date du ${dueDate}.

Pensez à renouveler pour éviter la coupure et la suspension de votre service.

Cliquez sur le lien suivant pour renouveler :
${renewalLink}

Merci de nous faire confiance.

${companyName}`;

      results.push({
        clientName: sub.client_name,
        serviceName: sub.service_name,
        dueDate: sub.next_due_date,
        email: clientEmail || undefined,
      });

      // Log the reminder (in production, integrate with an email service)
      console.log(`Reminder for ${sub.client_name}: ${sub.service_name} due ${sub.next_due_date}`);
      console.log(`Email body:\n${emailBody}`);
    }

    return new Response(
      JSON.stringify({
        message: `Found ${results.length} subscriptions due within 7 days`,
        count: results.length,
        subscriptions: results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
