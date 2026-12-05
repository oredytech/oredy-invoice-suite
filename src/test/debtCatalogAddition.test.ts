import { describe, expect, it, vi } from 'vitest';
import { creditDebtAddition } from '@/lib/creditSale';
import { syncOfflineQueueItem } from '@/lib/cloudSync';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(() => ({ abortSignal: vi.fn().mockResolvedValue({ error: null }) })), from: vi.fn() } }));
import { supabase } from '@/integrations/supabase/client';

const debt = { totalAmount: 10, paidAmount: 4, dueDate: '2099-01-01', productService: 'Premier achat' };
const product = { kind: 'product' as const, id: 'product-id', quantity: 3, unitPrice: 2 };

describe('produit ou service ajouté à une dette existante', () => {
  it('ajoute 3 produits à 2 USD à une dette de 10 USD', () => {
    expect(creditDebtAddition(debt, product, 'Cahier', 8).totalAmount).toBe(16);
  });
  it('conserve les 4 USD déjà payés et calcule un solde de 12 USD', () => {
    expect(creditDebtAddition(debt, product, 'Cahier', 8)).toMatchObject({ remainingAmount: 12, status: 'partial' });
    expect(debt.paidAmount).toBe(4);
  });
  it('soustrait exactement 3 produits du stock de 8', () => {
    expect(creditDebtAddition(debt, product, 'Cahier', 8).newStock).toBe(5);
  });
  it('refuse un stock insuffisant sans calculer de nouvelle dette', () => {
    expect(() => creditDebtAddition(debt, product, 'Cahier', 2)).toThrow('Stock insuffisant');
  });
  it('calcule le service sans sortie de stock', () => {
    expect(creditDebtAddition(debt, { ...product, kind: 'service', quantity: 2, unitPrice: 5 }, 'Hébergement')).toMatchObject({ totalAmount: 20, remainingAmount: 16, newStock: undefined });
  });
  it('garde les achats précédents dans la description', () => {
    expect(creditDebtAddition(debt, product, 'Cahier', 8).productService).toBe('Premier achat\nCahier × 3');
  });
  it('refuse une quantité fractionnaire', () => {
    expect(() => creditDebtAddition(debt, { ...product, quantity: 1.5 }, 'Cahier', 8)).toThrow('entier positif');
  });
  it('arrondit le produit du prix converti seulement au total', () => {
    expect(creditDebtAddition(debt, { ...product, unitPrice: 0.333333 }, 'Cahier', 8).totalAmount).toBe(11);
  });
  it('synchronise par identifiant stable sans écraser la dette ni envoyer un second mouvement de stock', async () => {
    await syncOfflineQueueItem({ id: 'queue-id', type: 'debt', action: 'update', timestamp: 1, retryCount: 0, data: { id: 'debt-id', userId: 'user-id', creditAddition: { operationId: 'operation-id', item: product, name: 'Cahier' } } }, 'user-id');
    expect(supabase.rpc).toHaveBeenCalledWith('add_debt_catalog_amount', { p_debt_id: 'debt-id', p_operation_id: 'operation-id', p_item: product });
    expect(supabase.from).not.toHaveBeenCalled();
  });
});