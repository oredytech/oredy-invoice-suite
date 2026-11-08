import { describe, it, expect } from 'vitest';
import { DEFAULT_ROLE_PRESETS, normalizePermissions, validateRoleName, canDeleteRole } from '@/lib/teamRoles';
import { monthlyResult, unpaidFixedTotal, chargeDueDate, chargeAppliesToMonth, type FixedCharge } from '@/lib/fixedCharges';
import { stockStatus, marginPercent, inventoryMovement, suggestedReorder } from '@/lib/stockRules';

const id = (a: number) => a;
const convert = (a: number) => id(a);

describe('Catégories de rôles', () => {
  it('propose Administrateur, Éditeur et Lecteur', () => expect(DEFAULT_ROLE_PRESETS.map(r => r.name)).toEqual(['Administrateur', 'Éditeur', 'Lecteur']));
  it("l'administrateur modifie tout", () => expect(Object.values(DEFAULT_ROLE_PRESETS[0].permissions).every(v => v === 'write')).toBe(true));
  it('le lecteur ne modifie rien', () => expect(Object.values(DEFAULT_ROLE_PRESETS[2].permissions).includes('write')).toBe(false));
  it('un accès non défini vaut aucun accès', () => expect(normalizePermissions({ clients: 'write', stock: 'admin' })).toMatchObject({ clients: 'write', stock: 'none', invoices: 'none' }));
  it('refuse deux catégories du même nom', () => expect(validateRoleName(' éditeur ', [{ id: '1', name: 'Éditeur' }])).not.toBeNull());
  it('accepte de garder son nom en modification', () => expect(validateRoleName('Éditeur', [{ id: '1', name: 'Éditeur' }], '1')).toBeNull());
  it('bloque la suppression si des membres utilisent la catégorie', () => expect(canDeleteRole('r1', [{ roleId: 'r1' }])).toBe(false));
});

const charge: FixedCharge = { id: 'c1', userId: 'u', name: 'Loyer bureau', category: 'Loyer', amount: 200, currency: 'USD', dueDay: 31, startMonth: '2026-09', endMonth: null, isActive: true, notes: null, createdAt: '', updatedAt: '' };

describe('Charges fixes mensuelles', () => {
  it("ne compte pas avant le mois de début", () => expect(chargeAppliesToMonth(charge, '2026-08')).toBe(false));
  it('ne compte plus après le mois de fin', () => expect(chargeAppliesToMonth({ ...charge, endMonth: '2026-10' }, '2026-11')).toBe(false));
  it("l'échéance du 31 tombe le dernier jour de février", () => expect(chargeDueDate(31, '2027-02').getDate()).toBe(28));
  it('déduit la charge du bénéfice du mois', () => {
    const r = monthlyResult({ month: '2026-11', invoices: [{ total: 1000, currency: 'USD', date: '2026-11-03' }], expenses: [{ amount: 100, currency: 'USD', expenseDate: '2026-11-05' }], charges: [charge], convert, target: 'USD' });
    expect(r).toMatchObject({ revenue: 1000, variable: 100, fixed: 200, profit: 700 });
  });
  it('une charge payée ne compte qu’une fois, au montant réellement payé', () => {
    const r = monthlyResult({ month: '2026-11', invoices: [], expenses: [{ amount: 210, currency: 'USD', expenseDate: '2026-11-30', recurringExpenseId: 'c1', period: '2026-11' }], charges: [charge], convert, target: 'USD' });
    expect(r).toMatchObject({ variable: 0, fixed: 210, profit: -210 });
  });
  it('cumule les mois non payés jusqu’au mois en cours', () => expect(unpaidFixedTotal([charge], [{ amount: 200, currency: 'USD', expenseDate: '2026-10-01', recurringExpenseId: 'c1', period: '2026-10' }], '2026-11', convert, 'USD')).toBe(400));
});

describe('Stock', () => {
  it('rupture à zéro', () => expect(stockStatus({ quantityInStock: 0, minStockAlert: 5 })).toBe('out'));
  it('stock faible au seuil', () => expect(stockStatus({ quantityInStock: 5, minStockAlert: 5 })).toBe('low'));
  it('marge sur le prix de vente', () => expect(marginPercent(100, 75)).toBe(25));
  it('pas de marge sans prix d’achat', () => expect(marginPercent(100, null)).toBeNull());
  it("l'inventaire corrige l'écart compté", () => expect(inventoryMovement(12, 9)).toEqual({ change: -3, quantity: 3, movementType: 'exit' }));
  it('suggère de recommander jusqu’au double du seuil', () => expect(suggestedReorder({ quantityInStock: 2, minStockAlert: 5 })).toBe(8));
});
