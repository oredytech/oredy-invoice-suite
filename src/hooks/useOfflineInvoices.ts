import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Invoice, InvoiceItem, DocumentType, PaymentStatus, Currency } from '@/types/invoice';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import {
  saveInvoiceOffline,
  getInvoicesOffline,
  deleteInvoiceOffline,
  addToSyncQueue,
  bulkSaveInvoices,
  getSyncQueue,
  getDebtsOffline,
  saveDebtOffline, getProfileOffline,
} from '@/lib/offlineDatabase';
import { logActivity } from '@/lib/activityLog';
import { debtStatusForInvoice, invoiceDebtBalance } from '@/lib/invoiceDebt';
import { buildLegalSnapshot, normalizeLegalFields, ALL_LEGAL_FIELDS } from '@/lib/legalInfo';

export const useOfflineInvoices = () => {
  const { user, isOnline } = useOfflineAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<Invoice[]> => {
    if (!user) return [];

    try {
      const { data: invoicesData, error: invoicesError } = await supabase
        .from('invoices')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false }).abortSignal(networkSignal());

      if (invoicesError) throw invoicesError;

      const invoicesWithItems = await Promise.all(
        (invoicesData || []).map(async (inv) => {
          const { data: items, error: itemsError } = await supabase
            .from('invoice_items')
            .select('*')
            .eq('invoice_id', inv.id)
            .order('sort_order', { ascending: true }).abortSignal(networkSignal());

          if (itemsError) throw itemsError;

          return {
            id: inv.id,
            userId: inv.user_id,
            templateId: inv.template_id,
            documentType: inv.document_type as DocumentType,
            invoiceNumber: inv.invoice_number,
            clientName: inv.client_name,
            clientWebsite: inv.client_website,
            clientTVA: inv.client_tva,
            paymentStatus: inv.payment_status as PaymentStatus,
            currency: inv.currency as Currency,
            date: inv.invoice_date,
            paymentMethod: inv.payment_method || '',
            note: inv.note || '',
            total: Number(inv.total),
            advanceAmount: Number((inv as any).advance_amount || 0),
            legalSnapshot: (inv as any).legal_snapshot || null,
            legalHistoryId: (inv as any).legal_history_id || null,
            createdAt: inv.created_at,
            updatedAt: inv.updated_at,
            items: (items || []).map((item) => ({
              id: item.id,
              productId: item.product_id || undefined,
              unitCost: item.unit_cost == null ? null : Number(item.unit_cost),
              saleMode: (item as any).sale_mode === 'wholesale' ? 'wholesale' : (item as any).sale_mode === 'retail' ? 'retail' : undefined,
              designation: item.designation,
              description: item.description,
              priceHT: Number(item.price_ht),
              quantity: item.quantity || 1,
              sortOrder: item.sort_order || 0,
            })),
          };
        })
      );

      // Save to offline storage
      const pending = (await getSyncQueue()).filter(q => q.type === 'invoice' && q.data.userId === user.id);
      const merged = new Map(invoicesWithItems.map(i => [i.id, i as Invoice]));
      for (const q of pending) {
        if (q.action === 'delete') merged.delete(q.data.id);
        else merged.set(q.data.id, q.data);
      }
      const result = [...merged.values()];
      await bulkSaveInvoices(result);
      return result;
    } catch (error) {
      console.error('Error fetching from cloud:', error);
      throw error;
    }
  }, [user?.id, user?.isOffline]);

  const fetchInvoices = useCallback(async () => {
    if (!user?.id) { setInvoices([]); setLoading(false); return; }
    try {
      await loadLocalFirst({
        key: `${user.id}:invoices`,
        readLocal: async () => {
          const local = await getInvoicesOffline(user.id);
          return await (local => local)(local);
        },
        publish: setInvoices,
        ready: () => setLoading(false),
        refresh: isOnline && !user.isOffline ? fetchFromCloud : undefined,
      });
    } catch (error) { console.error('Local invoices read failed:', error); }
  }, [user?.id, user?.isOffline, isOnline, fetchFromCloud]);

  useEffect(() => {
    void fetchInvoices();
    if (!user) return;
    return watchLocalCache(`${user.id}:invoices`, async () => getInvoicesOffline(user.id), setInvoices);
  }, [fetchInvoices]);

  const addInvoice = async (
    invoice: Omit<Invoice, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<Invoice | null> => {
    if (!user) {
      toast.error('Vous devez être connecté');
      return null;
    }

    // Capture the legal information version used for this document
    let legalSnapshot: any = (invoice as any).legalSnapshot ?? null;
    let legalHistoryId: string | null = (invoice as any).legalHistoryId ?? null;
    if (!legalSnapshot) {
      const localProfile = await getProfileOffline(user.id);
      if (localProfile) {
        legalSnapshot = buildLegalSnapshot(localProfile, normalizeLegalFields(localProfile.legalFieldsConfig));
        if (!ALL_LEGAL_FIELDS.some(k => legalSnapshot[k])) legalSnapshot = null;
      }
    }

    const newInvoice: Invoice = {
      ...invoice,
      legalSnapshot,
      legalHistoryId,
      id: crypto.randomUUID(),
      userId: user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      // Save locally first
      await saveInvoiceOffline(newInvoice);
      setInvoices((prev) => [newInvoice, ...prev]);

      // If online, save to cloud
      // Queue for later sync
        await addToSyncQueue('invoice', 'create', newInvoice);

      toast.success('Facture enregistrée');
      logActivity({ userId: user.id, action: 'created', entityType: 'invoice', entityId: newInvoice.id, entityLabel: newInvoice.invoiceNumber || newInvoice.clientName });
      return newInvoice;
    } catch (error) {
      console.error('Error adding invoice:', error);
      toast.error("Erreur lors de l'enregistrement");
      return null;
    }
  };

  const updateInvoice = async (
    id: string,
    invoice: Omit<Invoice, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<Invoice | null> => {
    if (!user) {
      toast.error('Vous devez être connecté');
      return null;
    }

    const updatedInvoice: Invoice = {
      ...invoices.find((i) => i.id === id),
      ...invoice,
      id,
      userId: user.id,
      createdAt: invoices.find((i) => i.id === id)?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      // Save locally first
      await saveInvoiceOffline(updatedInvoice);
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? updatedInvoice : inv)));

      const linkedDebt = (await getDebtsOffline(user.id)).find(debt => debt.invoiceId === id);
      let updatedDebt: any = null;
      if (linkedDebt) {
        const balance = invoiceDebtBalance(updatedInvoice);
        updatedDebt = {
          ...linkedDebt,
          ...balance,
          status: debtStatusForInvoice(balance.remainingAmount, balance.paidAmount, linkedDebt.dueDate),
          updatedAt: new Date().toISOString(),
        };
        await saveDebtOffline(updatedDebt);
      }

      // If online, update cloud
      await addToSyncQueue('invoice', 'update', updatedInvoice);

      if (updatedDebt) {
        await addToSyncQueue('debt', 'update', updatedDebt);
      }

      toast.success('Facture mise à jour');
      logActivity({ userId: user.id, action: 'updated', entityType: 'invoice', entityId: id, entityLabel: updatedInvoice.invoiceNumber || updatedInvoice.clientName });
      return updatedInvoice;
    } catch (error) {
      console.error('Error updating invoice:', error);
      toast.error('Erreur lors de la mise à jour');
      return null;
    }
  };

  const deleteInvoice = async (id: string) => {
    try {
      // Delete locally first
      await deleteInvoiceOffline(id);
      setInvoices((prev) => prev.filter((inv) => inv.id !== id));

      // If online, delete from cloud
      await addToSyncQueue('invoice', 'delete', { id, userId: user?.id });

      toast.success('Facture supprimée');
      logActivity({ userId: user?.id, action: 'deleted', entityType: 'invoice', entityId: id });
    } catch (error) {
      console.error('Error deleting invoice:', error);
      toast.error('Erreur lors de la suppression');
    }
  };

  const convertProformaToInvoice = async (id: string): Promise<boolean> => {
    if (!user) {
      toast.error('Vous devez être connecté');
      return false;
    }

    try {
      const invoice = invoices.find((inv) => inv.id === id);
      if (!invoice) return false;

      const updatedInvoice: Invoice = {
        ...invoice,
        documentType: 'facture',
        paymentStatus: 'paid',
        updatedAt: new Date().toISOString(),
      };

      // Save locally first
      await saveInvoiceOffline(updatedInvoice);
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === id ? updatedInvoice : inv))
      );

      // If online, update cloud
      await addToSyncQueue('invoice', 'update', updatedInvoice);

      toast.success('Proforma convertie en facture!');
      return true;
    } catch (error) {
      console.error('Error converting proforma:', error);
      toast.error('Erreur lors de la conversion');
      return false;
    }
  };

  const getStats = () => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const totalInvoiced = invoices
      .filter((inv) => inv.documentType === 'facture')
      .reduce((sum, inv) => sum + inv.total, 0);

    const unpaidInvoices = invoices
      .filter((inv) => inv.paymentStatus === 'unpaid')
      .reduce((sum, inv) => sum + inv.total, 0);

    const monthlyRevenue = invoices
      .filter((inv) => {
        const date = new Date(inv.createdAt);
        return (
          date.getMonth() === currentMonth &&
          date.getFullYear() === currentYear &&
          inv.paymentStatus === 'paid'
        );
      })
      .reduce((sum, inv) => sum + inv.total, 0);

    return { totalInvoiced, unpaidInvoices, monthlyRevenue, totalDocuments: invoices.length };
  };

  return {
    invoices,
    loading,
    addInvoice,
    updateInvoice,
    deleteInvoice,
    convertProformaToInvoice,
    getStats,
    refetch: fetchInvoices,
  };
};
