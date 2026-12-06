import { supabase } from '@/integrations/supabase/client';
import { uploadProductImage } from '@/lib/productImage';
import type { SyncQueueItem } from '@/lib/offlineDatabase';
import { networkSignal } from '@/lib/localFirst';

function throwIfError(result: { error: unknown | null }) {
  if (result.error) throw result.error;
}

/** Uploads local canvas images only when the queued template is replayed online. */
async function uploadCanvasImages(value: unknown, userId: string): Promise<unknown> {
  if (!Array.isArray(value)) return value;
  return Promise.all(value.map(async (element) => {
    const src = element?.src;
    if (element?.kind !== 'image' || element?.imageSource !== 'custom' || typeof src !== 'string' || !src.startsWith('data:image/')) return element;
    const blob = await (await fetch(src)).blob();
    const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${userId}/canvas-${element.id}.${extension}`;
    const { error } = await supabase.storage.from('user-assets').upload(path, blob, { contentType: blob.type, upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from('user-assets').getPublicUrl(path);
    return { ...element, src: data.publicUrl };
  }));
}

/** Push one item from the main offline-first IndexedDB queue without dropping it on errors. */
export async function syncOfflineQueueItem(item: SyncQueueItem, userId: string) {
  const data = item.data;

  if (item.type === 'rental') {
    const allowed = ['properties', 'leases', 'rent_payments', 'property_inspections', 'rental_applications'];
    if (!allowed.includes(data.table)) throw new Error('Unknown rental table');
    const ownerColumn = data.table === 'rental_applications' ? 'owner_id' : 'user_id';
    if (item.action === 'delete') {
      throwIfError(await supabase.from(data.table).delete().eq('id', data.id).eq(ownerColumn, userId).abortSignal(networkSignal()));
    } else {
      const { public_token, created_at, updated_at, ...payload } = data.row;
      if (data.table === 'rental_applications') {
        throwIfError(await supabase.from('rental_applications').update({ status: payload.status }).eq('id', data.id).eq('owner_id', userId).abortSignal(networkSignal()));
      } else {
        throwIfError(await supabase.from(data.table).upsert({ ...payload, user_id: userId }).abortSignal(networkSignal()));
      }
    }
    return;
  }

  if (['expense', 'profile', 'template', 'client', 'contract', 'fixed_charge'].includes(item.type)) {
    const tables = { expense: 'expenses', profile: 'profiles', template: 'document_templates', client: 'clients', contract: 'contracts', fixed_charge: 'recurring_expenses' } as const;
    const kind = item.type as keyof typeof tables;
    const table = tables[kind];
    if (item.action === 'delete') {
      throwIfError(await supabase.from(table).delete().eq('id', data.id).eq('user_id', userId).abortSignal(networkSignal()));
      return;
    }
    const fields: Record<keyof typeof tables, string[]> = {
      fixed_charge: ['name', 'category', 'amount', 'currency', 'dueDay', 'startMonth', 'endMonth', 'isActive', 'notes'],
      expense: ['invoiceId', 'expenseType', 'clientId', 'description', 'category', 'amount', 'currency', 'expenseDate', 'supplier', 'paymentMethod', 'receiptUrl', 'notes', 'recurringExpenseId', 'period'],
      profile: ['companyName', 'companyEmail', 'companyPhone', 'companyWebsite', 'companyAddress', 'companyCity', 'companyCountry', 'companyPostalCode', 'sector', 'primaryCurrency', 'payoutPhone', 'legalForm', 'rccm', 'idNat', 'taxNumber', 'vatNumber', 'shareCapital', 'bankDetails', 'legalMentions', 'legalFieldsConfig'],
      client: ['name', 'email', 'phone', 'address', 'city', 'country', 'postalCode', 'taxNumber', 'website', 'notes'],
      contract: ['title', 'content', 'status', 'currency', 'totalAmount', 'startDate', 'endDate', 'notes', 'templateId', 'clientId', 'subscriptionId'],
      template: ['name', 'documentType', 'logoUrl', 'signatureUrl', 'stampUrl', 'primaryColor', 'secondaryColor', 'accentColor', 'headerBgColor', 'paperFormat', 'showCurves', 'showFooter', 'footerWebsite', 'footerPhone', 'footerEmail', 'headerTitle', 'customNumberPrefix', 'nextInvoiceNumber', 'signatureSize', 'logoSize', 'stampSize', 'isDefault', 'headerLayout', 'signatureStampOverlap', 'signatureStampOffsetX', 'signatureStampOffsetY', 'isAdminTemplate', 'layoutMode', 'canvasElements', 'canvasBackground'],
    };
    const payload: Record<string, unknown> = { user_id: userId };
    if (kind !== 'profile') payload.id = data.id;
    for (const key of fields[kind]) {
      if (data[key] !== undefined) payload[key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`)] = data[key];
    }
    if (kind === 'template' && payload.canvas_elements) {
      payload.canvas_elements = await uploadCanvasImages(payload.canvas_elements, userId);
    }
    if (kind === 'profile') {
      throwIfError(await supabase.from('profiles').update(payload).eq('user_id', userId).abortSignal(networkSignal()));
    } else {
      throwIfError(await supabase.from(table).upsert(payload as never).abortSignal(networkSignal()));
    }
    return;
  }

  if (item.type === 'invoice') {
    if (item.action === 'delete') {
      const linked = await Promise.all([
        supabase.from('expenses').delete().eq('invoice_id', data.id).eq('user_id', userId).abortSignal(networkSignal()),
        supabase.from('debts').delete().eq('invoice_id', data.id).eq('user_id', userId).abortSignal(networkSignal()),
        supabase.from('payment_requests').delete().eq('invoice_id', data.id).eq('user_id', userId).abortSignal(networkSignal()),
        supabase.from('pdf_links').delete().eq('invoice_id', data.id).eq('user_id', userId).abortSignal(networkSignal()),
      ]);
      linked.forEach(throwIfError);
      throwIfError(await supabase.from('invoices').update({ deleted_at: new Date().toISOString() }).eq('id', data.id).eq('user_id', userId).abortSignal(networkSignal()));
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
    } as any).abortSignal(networkSignal()));
    throwIfError(await supabase.from('invoice_items').delete().eq('invoice_id', data.id).abortSignal(networkSignal()));
    if (data.items?.length) {
      throwIfError(await supabase.from('invoice_items').insert(data.items.map((line: any, index: number) => ({
        invoice_id: data.id, product_id: line.productId || null, unit_cost: line.unitCost ?? null, sale_mode: line.productId ? (line.saleMode || 'retail') : null, designation: line.designation, description: line.description || null,
        price_ht: line.priceHT, quantity: line.quantity || 1, sort_order: index,
      }))).abortSignal(networkSignal()));
    }
    return;
  }

  if (item.type === 'debt') {
    if (item.action === 'update' && data.creditAddition) {
      throwIfError(await supabase.rpc('add_debt_catalog_amount', {
        p_debt_id: data.id, p_operation_id: data.creditAddition.operationId, p_item: { ...data.creditAddition.item, ...(data.creditAddition.description?.trim() ? { description: data.creditAddition.description.trim() } : {}) },
      }).abortSignal(networkSignal()));
      return;
    }
    if (item.action === 'create' && data.creditItem) {
      throwIfError(await supabase.rpc('create_credit_debt', { p_debt: data }).abortSignal(networkSignal()));
      return;
    }
    if (item.action === 'delete') {
      throwIfError(await supabase.from('debts').update({ deleted_at: new Date().toISOString() }).eq('id', data.id).eq('user_id', userId).abortSignal(networkSignal()));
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
    }).abortSignal(networkSignal()));
    if (data.historyEntry) {
      throwIfError(await supabase.from('debt_history').upsert({
        id: data.historyEntry.id, debt_id: data.id, user_id: userId,
        action: data.historyEntry.action, changes: data.historyEntry.changes,
        created_at: data.historyEntry.created_at || data.updatedAt,
      }, { onConflict: 'id', ignoreDuplicates: true }).abortSignal(networkSignal()));
    }
    return;
  }

  if (item.type === 'product') {
    if (item.action === 'delete') {
      throwIfError(await supabase.from('products').update({ deleted_at: new Date().toISOString() }).eq('id', data.id).eq('user_id', userId).abortSignal(networkSignal()));
    } else {
      const imageUrl = await uploadProductImage(data.imageUrl, userId);
      throwIfError(await supabase.from('products').upsert({
        id: data.id, user_id: userId, name: data.name, description: data.description || null,
        sku: data.sku || null, price: data.price, currency: data.currency,
        quantity_in_stock: data.quantityInStock, min_stock_alert: data.minStockAlert,
        category: data.category || null, unit: data.unit, is_active: data.isActive,
        cost_price: data.costPrice ?? null, wholesale_price: data.wholesalePrice ?? null, supplier: data.supplier || null,
        image_url: imageUrl, is_listed: data.isListed ?? false, order_phone: data.orderPhone || null,
      }).abortSignal(networkSignal()));
    }
    return;
  }

  if (item.type === 'subscription') {
    if (item.action === 'delete') {
      throwIfError(await supabase.from('subscriptions').delete().eq('id', data.id).eq('user_id', userId).abortSignal(networkSignal()));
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
    }).abortSignal(networkSignal()));
    return;
  }

  if (item.type === 'subscription_service') {
    if (item.action === 'delete') {
      throwIfError(await supabase.from('subscription_services').delete().eq('id', data.id).eq('user_id', userId).abortSignal(networkSignal()));
      return;
    }
    throwIfError(await supabase.from('subscription_services').upsert({
      id: data.id, user_id: userId, name: data.name, description: data.description || null,
      default_price: data.defaultPrice || 0, default_currency: data.defaultCurrency || 'USD',
      default_frequency: data.defaultFrequency || 'monthly', is_active: data.isActive ?? true,
    }).abortSignal(networkSignal()));
    return;
  }

  throw new Error(`Type de synchronisation non pris en charge: ${item.type}`);
}
