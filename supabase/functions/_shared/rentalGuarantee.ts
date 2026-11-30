export interface RentalGuarantee {
  rent_amount: number;
  guarantee_months?: number | null;
  rent_paid_on?: string | null;
}

/** Calendar months, preserving the payment day and clamping month ends. */
export function guaranteeSchedule(rental: RentalGuarantee): { total: number; dueDate: string | null; dueDay: number | null } {
  const months = Number(rental.guarantee_months || 0);
  const rent = Number(rental.rent_amount);
  const total = Number.isFinite(rent) && rent >= 0 && Number.isInteger(months) && months >= 0 && months <= 120
    ? Math.round((rent * months + Number.EPSILON) * 100) / 100 : 0;
  const iso = rental.rent_paid_on;
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isInteger(months) || months <= 0 || months > 120) return { total, dueDate: null, dueDay: null };
  const [year, month, day] = iso.split('-').map(Number);
  const base = new Date(Date.UTC(year, month - 1, day));
  if (base.toISOString().slice(0, 10) !== iso) return { total, dueDate: null, dueDay: null };
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  const dueDate = new Date(Date.UTC(year, month - 1 + months, Math.min(day, last))).toISOString().slice(0, 10);
  return { total, dueDate, dueDay: day };
}

/** Payment coverage does not erase earlier arrears or create financial revenue. */
export function guaranteeCoversDate(rental: RentalGuarantee, iso: string): boolean {
  const { dueDate } = guaranteeSchedule(rental);
  return !!(dueDate && rental.rent_paid_on && iso >= rental.rent_paid_on && iso < dueDate);
}