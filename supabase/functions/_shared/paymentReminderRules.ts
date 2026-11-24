/** Rules shared by the daily invoice reminder email (edge function) and its tests. */
export interface ReminderInvoice {
  document_type?: string | null;
  payment_status?: string | null;
  total: number | string | null;
  advance_amount?: number | string | null;
}

/** Still to collect on a real invoice, advance deducted. 0 means no reminder. */
export function reminderAmountDue(inv: ReminderInvoice): number {
  if (inv.document_type !== 'facture') return 0;
  if (inv.payment_status === 'paid' || inv.payment_status === 'cancelled') return 0;
  const total = Math.max(0, Number(inv.total) || 0);
  const advance = Math.min(Math.max(0, Number(inv.advance_amount) || 0), total);
  return Math.round((total - advance) * 100) / 100;
}

export function reminderMessage(
  inv: ReminderInvoice & { client_name?: string | null; invoice_number: string; currency: string },
  daysOverdue: number,
): string {
  const due = reminderAmountDue(inv);
  const fmt = (n: number) => `${n.toLocaleString('fr-FR')} ${inv.currency}`;
  const total = Number(inv.total) || 0;
  const head = `Bonjour ${inv.client_name || ''},\n\n`;
  const end = ' Merci de procéder au règlement dans les meilleurs délais.';
  if (due < total) {
    const paid = Math.round((total - due) * 100) / 100;
    return `${head}Votre facture ${inv.invoice_number} d'un montant de ${fmt(total)} est en attente depuis ${daysOverdue} jour(s). Vous avez déjà réglé ${fmt(paid)} : il reste ${fmt(due)} à payer.${end}`;
  }
  return `${head}Votre facture ${inv.invoice_number} d'un montant de ${fmt(due)} est impayée depuis ${daysOverdue} jour(s).${end}`;
}
