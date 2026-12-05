import { supabase } from '@/integrations/supabase/client';
import { uploadProductImage } from '@/lib/productImage';
import type { SyncQueueItem } from '@/lib/offlineDatabase';

function throwIfError(result: { error: unknown | null }) {
  if (result.error) throw result.error;
}

/** Push one item from the main offline-first IndexedDB queue without dropping it on errors. */
export async function syncOfflineQueueItem(item: SyncQueueItem, userId: string) {
  const data = item.data;

  if (item.type === 'invoice') {
    if (item.action === 'delete') {
      const linked = await Promise.all([
        supabase.from('expenses').delete().eq('invoice_id', data.id).eq('user_id', userId),
        supabase.from('debts').delete().eq('invoice_id', data.id).eq('user_id', userId),
        supabase.from('payment_requests').delete().eq('invoice_id', data.id).eq('user_id', userId),
        supabase.from('pdf_links').delete().eq('invoice_id', data.id).eq('user_id', userId),
      ]);
      linked.forEach(throwIfError);
      throwIfError(await supabase.from('invoices').update({ deleted_at: new Date().toISOString() }).eq('id', data.id).eq('user_id', userId));
      return;
    }
    throwIfError(await supabase.from('invoices').upsert({
      id: data.id, user_id: userId, template_id: data.templateId || null,
      document_type: data.documentType, invoice_number: data.invoiceNumber,
      client_name: data.clientName, client_website: data.clientWebsite || null,
      client_tva: data.clientTVA || null, payment_status: data.paymentStatus,
      currency: data.currency, invoice_date: data.date, payment_method: data.paymentMethod || null,
      note: data.note || null, total: data.total, advance_amount: data.advanceAmount || 0,
      legal_snapshot: data.legalSnapshot || null, legal_history_id: data.legalHistoryId || null,
    } as any));
    throwIfError(await supabase.from('invoice_items').delete().eq('invoice_id', data.id));
    if (data.items?.length) {
      throwIfError(await supabase.from('invoice_items').insert(data.items.map((line: any, index: number) => ({
        invoice_id: data.id, product_id: line.productId || null, unit_cost: line.unitCost ?? null, designation: line.designation, description: line.description || null,
        price_ht: line.priceHT, quantity: line.quantity || 1, sort_order: index,
      }))));
    }
    return;
  }

  if (item.type === 'debt') {
    if (item.action === 'update' && data.creditAddition) {
      throwIfError(await supabase.rpc('add_debt_catalog_amount', {
        p_debt_id: data.id, p_operation_id: data.creditAddition.operationId, p_item: data.creditAddition.item,
      }));
      return;
    }
    if (item.action === 'create' && data.creditItem) {
      throwIfError(await supabase.rpc('create_credit_debt', { p_debt: data }));
      return;
    }
    if (item.action === 'delete') {
      throwIfError(await supabase.from('debts').update({ deleted_at: new Date().toISOString() }).eq('id', data.id).eq('user_id', userId));
      return;
    }
    throwIfError(await supabase.from('debts').upsert({
      id: data.id, user_id: userId, client_id: data.clientId || null, client_name: data.clientName,
      invoice_id: data.invoiceId || null, total_amount: data.totalAmount, paid_amount: data.paidAmount,
      remaining_amount: data.remainingAmount, currency: data.currency, due_date: data.dueDate,
      status: data.status, notes: data.notes || null, notification_sent: data.notificationSent || false,
      client_whatsapp: data.clientWhatsapp || null, client_email: data.clientEmail || null,
      product_service: data.productService || null, direction: data.direction || 'receivable',
      creditor_name: data.creditorName || null,
      credit_item: data.creditItem || null,
      ...(data.createdAt ? { created_at: data.createdAt } : {}),
    }));
    return;
  }

  if (item.type === 'product') {
    if (item.action === 'delete') {
      throwIfError(await supabase.from('products').update({ deleted_at: new Date().toISOString() }).eq('id', data.id).eq('user_id', userId));
    } else {
      const imageUrl = await uploadProductImage(data.imageUrl, userId);
      throwIfError(await supabase.from('products').upsert({
        id: data.id, user_id: userId, name: data.name, description: data.description || null,
        sku: data.sku || null, price: data.price, currency: data.currency,
        quantity_in_stock: data.quantityInStock, min_stock_alert: data.minStockAlert,
        category: data.category || null, unit: data.unit, is_active: data.isActive,
        cost_price: data.costPrice ?? null, supplier: data.supplier || null,
        image_url: imageUrl, is_listed: data.isListed ?? false, order_phone: data.orderPhone || null,
      }));
    }
    return;
  }

  if (item.type === 'subscription') {
    if (item.action === 'delete') {
      throwIfError(await supabase.from('subscriptions').delete().eq('id', data.id).eq('user_id', userId));
      return;
    }
    throwIfError(await supabase.from('subscriptions').upsert({
      id: data.id, user_id: userId, client_id: data.clientId || null, client_name: data.clientName,
      service_name: data.serviceName, service_instance: data.serviceInstance || '',
      frequency: data.frequency, amount: data.amount, currency: data.currency,
      provider_name: data.providerName || null, provider_cost: data.isOwnService ? 0 : (data.providerCost || 0),
      provider_cost_frequency: data.providerCostFrequency || 'period', is_own_service: data.isOwnService || false,
      start_date: data.startDate, next_due_date: data.nextDueDate, end_date: data.endDate || null,
      payment_method: data.paymentMethod || null, is_active: data.isActive, auto_renew: data.autoRenew,
      generated_count: data.generatedCount || 0, last_generated_at: data.lastGeneratedAt || null,
      notes: data.notes || null,
    }));
    return;
  }

  if (item.type === 'subscription_service') {
    if (item.action === 'delete') {
      throwIfError(await supabase.from('subscription_services').delete().eq('id', data.id).eq('user_id', userId));
      return;
    }
    throwIfError(await supabase.from('subscription_services').upsert({
      id: data.id, user_id: userId, name: data.name, description: data.description || null,
      default_price: data.defaultPrice || 0, default_currency: data.defaultCurrency || 'USD',
      default_frequency: data.defaultFrequency || 'monthly', is_active: data.isActive ?? true,
    }));
    return;
  }

  throw new Error(`Type de synchronisation non pris en charge: ${item.type}`);
}
