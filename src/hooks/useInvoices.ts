import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Invoice, InvoiceItem, DocumentType, PaymentStatus, Currency } from '@/types/invoice';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export const useInvoices = () => {
  const { user } = useOfflineAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchInvoices = useCallback(async () => {
    if (!user) {
      setInvoices([]);
      setLoading(false);
      return;
    }

    try {
      const { data: invoicesData, error: invoicesError } = await supabase
        .from('invoices')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (invoicesError) throw invoicesError;

      // Fetch items for each invoice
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
            createdAt: inv.created_at,
            updatedAt: inv.updated_at,
            items: (items || []).map((item) => ({
              id: item.id,
              designation: item.designation,
              description: item.description,
              priceHT: Number(item.price_ht),
              quantity: item.quantity || 1,
              sortOrder: item.sort_order || 0,
            })),
          };
        })
      );

      setInvoices(invoicesWithItems);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      toast.error('Erreur lors du chargement des factures');
    } finally {
      setLoading(false);
    }
  }, [user]);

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

    try {
      // Insert the invoice
      const { data: newInvoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert({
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
        })
        .select()
        .single();

      if (invoiceError) throw invoiceError;

      // Insert items
      if (invoice.items.length > 0) {
        const { error: itemsError } = await supabase
          .from('invoice_items')
          .insert(
            invoice.items.map((item, idx) => ({
              invoice_id: newInvoice.id,
              designation: item.designation,
              description: item.description,
              price_ht: item.priceHT,
              quantity: item.quantity || 1,
              sort_order: idx,
            }))
          );

        if (itemsError) throw itemsError;
      }

      await fetchInvoices();
      return invoices.find((i) => i.id === newInvoice.id) || null;
    } catch (error) {
      console.error('Error adding invoice:', error);
      toast.error('Erreur lors de l\'enregistrement');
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

    try {
      // Update the invoice
      const { data: updatedInvoice, error: invoiceError } = await supabase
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
        })
        .eq('id', id)
        .select()
        .single();

      if (invoiceError) throw invoiceError;

      // Delete existing items and insert new ones
      await supabase.from('invoice_items').delete().eq('invoice_id', id);

      if (invoice.items.length > 0) {
        const { error: itemsError } = await supabase
          .from('invoice_items')
          .insert(
            invoice.items.map((item, idx) => ({
              invoice_id: id,
              designation: item.designation,
              description: item.description,
              price_ht: item.priceHT,
              quantity: item.quantity || 1,
              sort_order: idx,
            }))
          );

        if (itemsError) throw itemsError;
      }

      await fetchInvoices();
      return invoices.find((i) => i.id === id) || null;
    } catch (error) {
      console.error('Error updating invoice:', error);
      toast.error('Erreur lors de la mise à jour');
      return null;
    }
  };

  const deleteInvoice = async (id: string) => {
    try {
      const { error } = await supabase.from('invoices').delete().eq('id', id);
      if (error) throw error;
      setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    } catch (error) {
      console.error('Error deleting invoice:', error);
      toast.error('Erreur lors de la suppression');
    }
  };

  // Convert proforma to invoice (mark as paid)
  const convertProformaToInvoice = async (id: string): Promise<boolean> => {
    if (!user) {
      toast.error('Vous devez être connecté');
      return false;
    }

    try {
      const { error } = await supabase
        .from('invoices')
        .update({
          document_type: 'facture',
          payment_status: 'paid',
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;

      // Update local state
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === id
            ? { ...inv, documentType: 'facture' as const, paymentStatus: 'paid' as const }
            : inv
        )
      );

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
    refetch: fetchInvoices 
  };
};
