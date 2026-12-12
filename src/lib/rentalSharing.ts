import type { TenantRental } from './tenantRentals';
export function rentalSharePath(token: string) { return `/location-partagee/${token}`; }
export function safeRentalReturn(path: string | null) {
  return !!path && /^\/location-partagee\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path) ? path : null;
}
export function rentalShareMessage(name: string, url: string) {
  return `Bonjour, voici les détails de ma location « ${name} » : ${url}\nVous pouvez consulter le logement sans compte, puis créer un compte FACELECT et demander son rattachement à votre espace bailleur. Je confirmerai votre demande.`;
}
/** Only the rental's own fields may be published; never local queue flags or account credentials. */
export function rentalSharePayload(r: TenantRental) {
  return { id: r.id, user_id: r.user_id, name: r.name, address: r.address, landlord_name: r.landlord_name,
    landlord_phone: r.landlord_phone, landlord_email: r.landlord_email, rent_amount: r.rent_amount,
    currency: r.currency, due_day: r.due_day, start_date: r.start_date, end_date: r.end_date,
    guarantee_months: r.guarantee_months || 0, rent_paid_on: r.rent_paid_on || null,
    notes: r.notes, payments: r.payments, created_at: r.created_at, updated_at: r.updated_at };
}