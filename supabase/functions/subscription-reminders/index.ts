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

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get all active subscriptions
    const { data: subscriptions, error: subError } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("is_active", true);

    if (subError) throw subError;

    const reminders: {
      user_id: string;
      title: string;
      message: string;
      type: string;
      subscription_id: string;
    }[] = [];

    const siteUrl = Deno.env.get("PUBLIC_SITE_URL") || "https://facelect.com";

    // Crée un lien de paiement Mobile Money pour un renouvellement
    const buildPayLink = async (sub: any): Promise<string> => {
      try {
        if (!sub.amount || Number(sub.amount) <= 0) return "";
        const { data, error } = await supabase
          .from("payment_requests")
          .insert({
            user_id: sub.user_id,
            amount: sub.amount,
            currency: sub.currency || "CDF",
            reference: `ABO-${sub.service_name}`,
            description: `Renouvellement ${sub.service_name} — ${sub.client_name}`,
            recipient_name: sub.client_name,
          })
          .select("id, public_token")
          .single();
        if (error || !data) return "";
        return `${siteUrl}/pay/${data.public_token || data.id}`;
      } catch (_e) {
        return "";
      }
    };

    for (const sub of subscriptions || []) {
      const dueDate = new Date(sub.next_due_date);
      dueDate.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil(
        (dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (diffDays > 7) continue;

      const payLink = await buildPayLink(sub);
      const paySuffix = payLink ? `\nLien de paiement : ${payLink}` : "";

      if (diffDays < 0) {
        reminders.push({
          user_id: sub.user_id,
          title: `⚠️ Abonnement en retard`,
          message: `L'abonnement "${sub.service_name}" de ${sub.client_name} est en retard de ${Math.abs(diffDays)} jour(s). Montant: ${sub.amount} ${sub.currency}${paySuffix}`,
          type: "overdue",
          subscription_id: sub.id,
        });
      } else if (diffDays === 0) {
        reminders.push({
          user_id: sub.user_id,
          title: `📅 Échéance aujourd'hui`,
          message: `L'abonnement "${sub.service_name}" de ${sub.client_name} arrive à échéance aujourd'hui. Montant: ${sub.amount} ${sub.currency}${paySuffix}`,
          type: "reminder",
          subscription_id: sub.id,
        });
      } else if (diffDays <= 3) {
        reminders.push({
          user_id: sub.user_id,
          title: `🔔 Échéance dans ${diffDays} jour(s)`,
          message: `L'abonnement "${sub.service_name}" de ${sub.client_name} expire le ${dueDate.toLocaleDateString("fr-FR")}. Montant: ${sub.amount} ${sub.currency}${paySuffix}`,
          type: "reminder",
          subscription_id: sub.id,
        });
      } else {
        reminders.push({
          user_id: sub.user_id,
          title: `📋 Rappel d'abonnement`,
          message: `L'abonnement "${sub.service_name}" de ${sub.client_name} expire dans ${diffDays} jours. Montant: ${sub.amount} ${sub.currency}${paySuffix}`,
          type: "reminder",
          subscription_id: sub.id,
        });
      }
    }

    if (reminders.length === 0) {
      return new Response(
        JSON.stringify({ success: true, created: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check for existing notifications today to avoid duplicates
    const { data: existing } = await supabase
      .from("notifications")
      .select("subscription_id, type, user_id")
      .gte("created_at", today.toISOString());

    const existingSet = new Set(
      (existing || []).map(
        (n: any) => `${n.user_id}-${n.subscription_id}-${n.type}`
      )
    );

    const newReminders = reminders.filter(
      (r) => !existingSet.has(`${r.user_id}-${r.subscription_id}-${r.type}`)
    );

    if (newReminders.length > 0) {
      const { error: insertError } = await supabase
        .from("notifications")
        .insert(newReminders);

      if (insertError) throw insertError;
    }

    console.log(`Created ${newReminders.length} subscription reminders`);

    return new Response(
      JSON.stringify({ success: true, created: newReminders.length, total_checked: subscriptions?.length || 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Subscription reminders error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
