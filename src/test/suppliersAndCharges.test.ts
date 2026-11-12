import { describe, it, expect } from 'vitest';
import { deliveryProgress, validateDeliveryDraft, validateReceivedQuantity } from '@/lib/suppliers';
import { chargeFromTenantRental } from '@/lib/fixedCharges';

describe('supplier deposits', () => {
  it('pending deposits count as nothing received or sold', () => {
    expect(deliveryProgress({ status: 'pending', quantity: 20, received_quantity: null, sold: 5 })).toMatchObject({ received: 0, sold: 0, remaining: 0 });
  });
  it('received deposits show sold, remaining and sales amount', () => {
    expect(deliveryProgress({ status: 'received', quantity: 20, received_quantity: 18, sold: 6, sale_price: 2.5 }))
      .toEqual({ received: 18, sold: 6, remaining: 12, percent: 33, salesAmount: 15 });
  });
  it('sold never exceeds what the shop received', () => {
    expect(deliveryProgress({ status: 'received', quantity: 10, received_quantity: 10, sold: 14 }).sold).toBe(10);
  });
  it('rejects a deposit without name or with zero quantity', () => {
    expect(validateDeliveryDraft({ productName: ' ', quantity: 3, unitCost: 1, suggestedPrice: '' })).not.toBeNull();
    expect(validateDeliveryDraft({ productName: 'Savon', quantity: 0, unitCost: 1, suggestedPrice: '' })).not.toBeNull();
    expect(validateDeliveryDraft({ productName: 'Savon', quantity: 12, unitCost: 0.5, suggestedPrice: 1 })).toBeNull();
  });
  it('shop can validate between 1 and the announced quantity', () => {
    expect(validateReceivedQuantity(0, 10)).not.toBeNull();
    expect(validateReceivedQuantity(11, 10)).not.toBeNull();
    expect(validateReceivedQuantity(10, 10)).toBeNull();
  });
});

describe('fixed charge from rented home', () => {
  const rental = { name: 'Appartement Himbi', landlord_name: 'Jean', landlord_phone: '+243990000000', rent_amount: 250, currency: 'USD', due_day: 5, start_date: '2026-03-01', end_date: '2027-02-28' };
  it('copies rent, currency, due day and lease months', () => {
    expect(chargeFromTenantRental(rental)).toMatchObject({ name: 'Loyer — Appartement Himbi', category: 'Loyer', amount: 250, currency: 'USD', dueDay: 5, startMonth: '2026-03', endMonth: '2027-02' });
  });
  it('open-ended lease has no last month', () => {
    expect(chargeFromTenantRental({ ...rental, end_date: null }).endMonth).toBe('');
  });
});
