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
  saveDebtOffline,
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
        .order('created_at', { ascending: false });

      if (invoicesError) throw invoicesError;

      const invoicesWithItems = await Promise.all(
        (invoicesData || []).map(async (inv) => {
          const { data: items } = await supabase
            .from('invoice_items')
            .select('*')
            .eq('invoice_id', inv.id)
            .order('sort_order', { ascending: true });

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
  }, [user]);

  const fetchInvoices = useCallback(async () => {
    if (!user) {
      setInvoices([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      // Always try local first
      const localInvoices = await getInvoicesOffline(user.id);
      
      if (localInvoices.length > 0) {
        setInvoices(localInvoices);
      }

      // If online, sync with cloud
      if (isOnline && !user.isOffline) {
        try {
          const cloudInvoices = await fetchFromCloud();
          setInvoices(cloudInvoices);
        } catch (error) {
          console.log('Using local data due to cloud error');
          // Keep using local data
        }
      }
    } catch (error) {
      console.error('Error fetching invoices:', error);
      toast.error('Erreur lors du chargement des factures');
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, fetchFromCloud]);

  useEffect(() => {
    fetchInvoices();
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
    if (!legalSnapshot && isOnline && !user.isOffline) {
      try {
        const { data: prof } = await supabase
          .from('profiles')
          .select('legal_form, rccm, id_nat, tax_number, vat_number, share_capital, bank_details, legal_mentions, legal_fields_config')
          .eq('user_id', user.id)
          .maybeSingle();
        if (prof) {
          const p: any = prof;
          legalSnapshot = buildLegalSnapshot(
            {
              legalForm: p.legal_form,
              rccm: p.rccm,
              idNat: p.id_nat,
              taxNumber: p.tax_number,
              vatNumber: p.vat_number,
              shareCapital: p.share_capital,
              bankDetails: p.bank_details,
              legalMentions: p.legal_mentions,
            },
            normalizeLegalFields(p.legal_fields_config)
          );
          const hasValue = ALL_LEGAL_FIELDS.some((k) => (legalSnapshot as any)[k]);
          if (!hasValue) legalSnapshot = null;
        }
        if (legalSnapshot) {
          const { data: hist } = await (supabase.from('profile_legal_history' as any) as any)
            .select('id')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          legalHistoryId = hist?.id ?? null;
        }
      } catch (e) {
        console.log('Legal snapshot unavailable', e);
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
      if (isOnline && !user.isOffline) {
        try {
          const { data: cloudInvoice, error: invoiceError } = await supabase
            .from('invoices')
            .insert({
              id: newInvoice.id,
              user_id: user.id,
              template_id: invoice.templateId,
              document_type: invoice.documentType,
              invoice_number: invoice.invoiceNumber,
              client_name: invoice.clientName,
              client_website: invoice.clientWebsite,
              client_tva: invoice.clientTVA,
              payment_status: invoice.paymentStatus,
              currency: invoice.currency,
              invoice_date: invoice.date,
              payment_method: invoice.paymentMethod,
              note: invoice.note,
              total: invoice.total,
              advance_amount: invoice.advanceAmount || 0,
              legal_snapshot: legalSnapshot,
              legal_history_id: legalHistoryId,
            } as any)
            .select()
            .single();

          if (invoiceError) throw invoiceError;

          if (invoice.items.length > 0) {
            await supabase.from('invoice_items').insert(
              invoice.items.map((item, idx) => ({
                invoice_id: newInvoice.id,
                product_id: item.productId || null,
                unit_cost: item.unitCost ?? null,
                designation: item.designation,
                description: item.description,
                price_ht: item.priceHT,
                quantity: item.quantity || 1,
                sort_order: idx,
              }))
            );
          }
        } catch (cloudError) {
          console.error('Cloud save failed, queued for sync:', cloudError);
          await addToSyncQueue('invoice', 'create', newInvoice);
        }
      } else {
        // Queue for later sync
        await addToSyncQueue('invoice', 'create', newInvoice);
      }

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
      if (isOnline && !user.isOffline) {
        try {
          const { error: updateError } = await supabase
            .from('invoices')
            .update({
              template_id: invoice.templateId,
              document_type: invoice.documentType,
              invoice_number: invoice.invoiceNumber,
              client_name: invoice.clientName,
              client_website: invoice.clientWebsite,
              client_tva: invoice.clientTVA,
              payment_status: invoice.paymentStatus,
              currency: invoice.currency,
              invoice_date: invoice.date,
              payment_method: invoice.paymentMethod,
              note: invoice.note,
              total: invoice.total,
              advance_amount: invoice.advanceAmount || 0,
            } as any)
            .eq('id', id)
            .select('id')
            .single();
          if (updateError) throw updateError;

          const { error: deleteError } = await supabase.from('invoice_items').delete().eq('invoice_id', id);
          if (deleteError) throw deleteError;

          if (invoice.items.length > 0) {
            const { error: itemsError } = await supabase.from('invoice_items').insert(
              invoice.items.map((item, idx) => ({
                invoice_id: id,
                product_id: item.productId || null,
                unit_cost: item.unitCost ?? null,
                designation: item.designation,
                description: item.description,
                price_ht: item.priceHT,
                quantity: item.quantity || 1,
                sort_order: idx,
              }))
            );
            if (itemsError) throw itemsError;
          }
        } catch (cloudError) {
          console.error('Cloud update failed, queued for sync:', cloudError);
          await addToSyncQueue('invoice', 'update', updatedInvoice);
        }
      } else {
        await addToSyncQueue('invoice', 'update', updatedInvoice);
      }

      if (updatedDebt) {
        if (isOnline && !user.isOffline) {
          try {
            const { error } = await supabase.from('debts').update({
              total_amount: updatedDebt.totalAmount,
              paid_amount: updatedDebt.paidAmount,
              remaining_amount: updatedDebt.remainingAmount,
              status: updatedDebt.status,
            }).eq('id', updatedDebt.id).eq('user_id', user.id);
            if (error) throw error;
          } catch {
            await addToSyncQueue('debt', 'update', updatedDebt);
          }
        } else {
          await addToSyncQueue('debt', 'update', updatedDebt);
        }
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
      if (isOnline && !user?.isOffline) {
        try {
          // Cascade-delete linked records first (some FKs are soft-linked)
          await Promise.all([
            supabase.from('expenses').delete().eq('invoice_id', id),
            supabase.from('debts').delete().eq('invoice_id', id),
            supabase.from('payment_requests').delete().eq('invoice_id', id),
            supabase.from('pdf_links').delete().eq('invoice_id', id),
          ]);
          await supabase.from('invoices').update({ deleted_at: new Date().toISOString() }).eq('id', id);
          // Clean local caches for related items
          try {
            const keys = ['facelect_expenses_cache', 'facelect_debts_cache'];
            for (const k of keys) {
              const raw = localStorage.getItem(k);
              if (!raw) continue;
              const arr = JSON.parse(raw);
              if (Array.isArray(arr)) {
                localStorage.setItem(k, JSON.stringify(arr.filter((x: any) => x.invoice_id !== id && x.invoiceId !== id)));
              }
            }
            window.dispatchEvent(new CustomEvent('invoice-deleted', { detail: { id } }));
          } catch {}
        } catch (cloudError) {
          console.error('Cloud delete failed, queued for sync:', cloudError);
          await addToSyncQueue('invoice', 'delete', { id });
        }
      } else {
        await addToSyncQueue('invoice', 'delete', { id });
      }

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
      if (isOnline && !user.isOffline) {
        try {
          await supabase
            .from('invoices')
            .update({
              document_type: 'facture',
              payment_status: 'paid',
              updated_at: new Date().toISOString(),
            })
            .eq('id', id);
        } catch (cloudError) {
          console.error('Cloud update failed, queued for sync:', cloudError);
          await addToSyncQueue('invoice', 'update', updatedInvoice);
        }
      } else {
        await addToSyncQueue('invoice', 'update', updatedInvoice);
      }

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
