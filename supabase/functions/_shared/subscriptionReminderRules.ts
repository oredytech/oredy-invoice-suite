export function serviceTitle(service: string, instance?: string | null): string {
  return instance?.trim() ? `${service.trim()} de ${instance.trim()}` : service.trim();
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
export function reminderMilestone(due: string, today: string): string | null {
  const date = new Date(`${due}T00:00:00Z`);
  const now = new Date(`${today}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || !Number.isFinite(now.getTime())) return null;
  const days = Math.round((date.getTime() - now.getTime()) / 86400000);
  const previousMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 0)).getUTCDate();
  previousMonth.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  if (iso(previousMonth) === today) return 'month';
  if ([15, 7, 3, 1, 0].includes(days)) return `days-${days}`;
  if (days < 0 && Math.abs(days) % 7 === 0) return `overdue-${Math.abs(days)}`;
  return null;
}

export interface ReminderData {
  company: string; service: string; instance?: string; frequency: string;
  due: string; amount: number; currency: string; paymentUrl: string;
  contacts?: string[];
}
export function renewalMessage(d: ReminderData): string {
  const frequencies: Record<string, string> = { weekly: 'hebdomadaire', monthly: 'mensuel', quarterly: 'trimestriel', yearly: 'annuel' };
  const date = new Date(`${d.due}T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
  return `Cher client de "${d.company}",\n\nVotre abonnement ${frequencies[d.frequency] || d.frequency} "${serviceTitle(d.service, d.instance)}" arrive à sa fin en date du ${date}.\n\nMontant à régler : ${d.amount.toLocaleString('fr-FR')} ${d.currency}\n\nPensez à renouveler pour éviter la coupure et la suspension de votre service.\n\nCliquez sur le lien suivant pour payer votre renouvellement :\n\n${d.paymentUrl}\n\nMerci de nous faire confiance.\n\n${d.company}${d.contacts?.length ? '\n' + d.contacts.filter(Boolean).join('\n') : ''}`;
}