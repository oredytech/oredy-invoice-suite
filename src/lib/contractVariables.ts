// Replaces [Variable] placeholders in contract template content
// with values from client/company/subscription data.

interface FillContext {
  client?: { name?: string; email?: string; phone?: string; address?: string; city?: string; country?: string };
  company?: { name?: string; email?: string; phone?: string; address?: string; city?: string; country?: string };
  subscription?: { serviceName?: string; frequency?: string; amount?: number; currency?: string; startDate?: string; endDate?: string; nextDueDate?: string };
  contract?: { number?: string; amount?: number; currency?: string; startDate?: string; endDate?: string };
  custom?: Record<string, string>;
}

function fmtDate(d?: string) {
  if (!d) return '';
  try { return new Date(d).toLocaleDateString('fr-FR'); } catch { return d; }
}

export function fillContractVariables(content: string, ctx: FillContext): string {
  const map: Record<string, string> = {
    '[Nom du client]': ctx.client?.name || '',
    '[Email client]': ctx.client?.email || '',
    '[Téléphone client]': ctx.client?.phone || '',
    '[Adresse client]': [ctx.client?.address, ctx.client?.city, ctx.client?.country].filter(Boolean).join(', '),

    '[Entreprise]': ctx.company?.name || '',
    '[Email entreprise]': ctx.company?.email || '',
    '[Téléphone entreprise]': ctx.company?.phone || '',
    '[Adresse entreprise]': [ctx.company?.address, ctx.company?.city, ctx.company?.country].filter(Boolean).join(', '),

    '[Service]': ctx.subscription?.serviceName || '',
    '[Fréquence]': ctx.subscription?.frequency || '',

    '[Montant]': (ctx.contract?.amount ?? ctx.subscription?.amount ?? '').toString(),
    '[Devise]': ctx.contract?.currency || ctx.subscription?.currency || '',

    '[Date début]': fmtDate(ctx.contract?.startDate || ctx.subscription?.startDate),
    '[Date fin]': fmtDate(ctx.contract?.endDate || ctx.subscription?.endDate || ctx.subscription?.nextDueDate),
    '[Date du jour]': fmtDate(new Date().toISOString()),
    '[Numéro contrat]': ctx.contract?.number || '',
  };

  let result = content;
  for (const [key, val] of Object.entries(map)) {
    result = result.split(key).join(val);
  }
  if (ctx.custom) {
    for (const [key, val] of Object.entries(ctx.custom)) {
      const k = key.startsWith('[') ? key : `[${key}]`;
      result = result.split(k).join(val || '');
    }
  }
  return result;
}