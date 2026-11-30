export interface TenantPayment { id: string; period: string; amount: number; currency: string; paid_at: string; method: string }
export interface TenantRental { id: string; user_id: string; name: string; address: string | null; landlord_name: string; landlord_phone: string; landlord_email: string | null; rent_amount: number; currency: string; due_day: number; start_date: string; end_date: string | null; guarantee_months?: number; rent_paid_on?: string | null; notes: string | null; payments: TenantPayment[]; created_at: string; updated_at: string }
export function rentalRecipientMatches(saved: string, supplied: string): boolean {
  return saved.replace(/\D/g, '') === supplied.replace(/\D/g, '');
}
export function paidRentalPeriods(rental: Pick<TenantRental, 'rent_amount' | 'currency' | 'payments'>, transfers: { status: string; rent_period: string | null; payout_amount: number | null; payout_currency: string | null }[]): string[] {
  const totals = new Map<string, number>();
  for (const payment of rental.payments) if (payment.currency === rental.currency) totals.set(payment.period, (totals.get(payment.period) || 0) + payment.amount);
  for (const transfer of transfers) if (transfer.status === 'completed' && transfer.rent_period && transfer.payout_currency === rental.currency) totals.set(transfer.rent_period, (totals.get(transfer.rent_period) || 0) + Number(transfer.payout_amount || 0));
  return [...totals].filter(([, total]) => total >= rental.rent_amount).map(([period]) => period);
}
