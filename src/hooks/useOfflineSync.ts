import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Invoice, DocumentTemplate } from '@/types/invoice';
import {
  isOnline,
  getSyncQueue,
  removeSyncQueueItem,
  saveInvoiceLocally,
  saveTemplateLocally,
  getLocalInvoices,
  getLocalTemplates,
  syncFromCloud,
  markInvoiceSynced,
} from '@/lib/offlineStorage';
import { toast } from 'sonner';
import { getSyncQueue as getMainSyncQueue, removeSyncQueueItem as removeMainSyncQueueItem } from '@/lib/offlineDatabase';
import { syncOfflineQueueItem } from '@/lib/cloudSync';

export function useOfflineSync() {
  const { user } = useOfflineAuth();
  const [online, setOnline] = useState(isOnline());
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      toast.success('Connexion rétablie - Synchronisation...');
      syncPendingChanges();
    };

    const handleOffline = () => {
      setOnline(false);
      toast.info('Mode hors ligne activé');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync pending changes to cloud
  const syncPendingChanges = useCallback(async () => {
    if (!user || !isOnline()) return;

    setSyncing(true);
    try {
      const queue = await getSyncQueue();

      for (const item of queue) {
        try {
          if (item.type === 'invoice') {
            if (item.action === 'create' || item.action === 'update') {
              const { error } = await supabase.from('invoices').upsert({
                id: item.data.id,
                user_id: user.id,
                template_id: item.data.templateId,
                document_type: item.data.documentType,
                invoice_number: item.data.invoiceNumber,
                client_name: item.data.clientName,
                client_website: item.data.clientWebsite,
                client_tva: item.data.clientTVA,
                payment_status: item.data.paymentStatus,
                currency: item.data.currency,
                invoice_date: item.data.date,
                payment_method: item.data.paymentMethod,
                note: item.data.note,
                total: item.data.total,
                advance_amount: item.data.advanceAmount || 0,
              });
              if (error) throw error;

              // Sync items
              await supabase.from('invoice_items').delete().eq('invoice_id', item.data.id);
              if (item.data.items?.length > 0) {
                await supabase.from('invoice_items').insert(
                  item.data.items.map((i: any, idx: number) => ({
                    invoice_id: item.data.id,
                    product_id: i.productId || null,
                    unit_cost: i.unitCost ?? null,
                    designation: i.designation,
                    description: i.description,
                    price_ht: i.priceHT,
                    quantity: i.quantity || 1,
                    sort_order: idx,
                  }))
                );
              }
              await markInvoiceSynced(item.data.id);
            } else if (item.action === 'delete') {
              await supabase.from('invoices').delete().eq('id', item.data.id);
            }
          }
          await removeSyncQueueItem(item.id);
        } catch (e) {
          console.error('Sync item failed:', e);
        }
      }

      const mainQueue = await getMainSyncQueue();
      const blockedIds = new Set<string>();
      for (const item of mainQueue) {
        if (item.data?.userId && item.data.userId !== user.id) continue;
        if (blockedIds.has(item.data.id) || blockedIds.has(item.data.creditItem?.id)) continue;
        try {
          await syncOfflineQueueItem(item, user.id);
          await removeMainSyncQueueItem(item.id);
        } catch (error) {
          blockedIds.add(item.data.id);
          console.error('Main offline sync item failed:', error);
        }
      }

      setLastSync(new Date());
      toast.success('Synchronisation terminée');
    } catch (e) {
      console.error('Sync failed:', e);
    } finally {
      setSyncing(false);
    }
  }, [user]);

  // Initial sync from cloud
  const initialSync = useCallback(async () => {
    if (!user || !isOnline()) return;

    setSyncing(true);
    try {
      // Fetch invoices from cloud
      const { data: invoicesData } = await supabase
        .from('invoices')
        .select('*')
        .eq('user_id', user.id);

      const invoices: Invoice[] = [];
      for (const inv of invoicesData || []) {
        const { data: items } = await supabase
          .from('invoice_items')
          .select('*')
          .eq('invoice_id', inv.id);

        invoices.push({
          id: inv.id,
          userId: inv.user_id,
          templateId: inv.template_id,
          documentType: inv.document_type as any,
          invoiceNumber: inv.invoice_number,
          clientName: inv.client_name,
          clientWebsite: inv.client_website,
          clientTVA: inv.client_tva,
          paymentStatus: inv.payment_status as any,
          currency: inv.currency as any,
          date: inv.invoice_date,
          paymentMethod: inv.payment_method || '',
          note: inv.note || '',
          total: Number(inv.total),
          advanceAmount: Number((inv as any).advance_amount || 0),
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
        });
      }

      // Fetch templates
      const { data: templatesData } = await supabase
        .from('document_templates')
        .select('*')
        .eq('user_id', user.id);

      const templates: DocumentTemplate[] = (templatesData || []).map((t) => ({
        id: t.id,
        userId: t.user_id,
        name: t.name,
        documentType: t.document_type as any,
        logoUrl: t.logo_url || '',
        signatureUrl: t.signature_url || '',
        primaryColor: t.primary_color || '#10B981',
        secondaryColor: t.secondary_color || '#0EA5E9',
        headerBgColor: t.header_bg_color || '#065F46',
        accentColor: t.accent_color || '#059669',
        showCurves: t.show_curves ?? true,
        showFooter: t.show_footer ?? true,
        headerTitle: t.header_title || '',
        footerWebsite: t.footer_website || '',
        footerPhone: t.footer_phone || '',
        footerEmail: t.footer_email || '',
        customNumberPrefix: t.custom_number_prefix || '',
        nextInvoiceNumber: t.next_invoice_number ?? 1,
        logoSize: t.logo_size ?? 64,
        signatureSize: t.signature_size ?? 120,
        paperFormat: (t.paper_format || 'A4') as any,
        isDefault: t.is_default ?? false,
        fontFamily: 'Inter' as const,
        textColor: '#1f2937',
        headerTextColor: '#ffffff',
        tableHeaderTextColor: '#ffffff',
        footerTextColor: '#6b7280',
        marginTop: 20,
        marginBottom: 20,
        marginLeft: 20,
        marginRight: 20,
        headerHeight: 80,
        footerHeight: 60,
        isAdminTemplate: (t as any).is_admin_template ?? false,
        createdByAdminEmail: undefined,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      }));

      await syncFromCloud(user.id, invoices, templates);
      setLastSync(new Date());
    } catch (e) {
      console.error('Initial sync failed:', e);
    } finally {
      setSyncing(false);
    }
  }, [user]);

  // Run initial sync on mount
  useEffect(() => {
    if (user && isOnline()) {
      initialSync();
    }
  }, [user, initialSync]);

  return {
    online,
    syncing,
    lastSync,
    syncPendingChanges,
    initialSync,
  };
}
