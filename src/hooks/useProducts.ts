import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import { uploadProductImage } from '@/lib/productImage';
import {
  saveProductOffline,
  getProductsOffline,
  deleteProductOffline,
  bulkSaveProducts,
  addToSyncQueue,
  getSyncQueue,
} from '@/lib/offlineDatabase';

export interface Product {
  id: string;
  userId: string;
  name: string;
  description?: string;
  sku?: string;
  price: number;
  currency: string;
  quantityInStock: number;
  minStockAlert: number;
  category?: string;
  unit: string;
  costPrice?: number | null;
  supplier?: string | null;
  imageUrl?: string | null;
  isListed?: boolean;
  orderPhone?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function mapFromDB(p: any): Product {
  return {
    id: p.id,
    userId: p.user_id || p.userId,
    name: p.name,
    description: p.description,
    sku: p.sku,
    price: Number(p.price ?? p.price),
    currency: p.currency,
    quantityInStock: p.quantity_in_stock ?? p.quantityInStock ?? 0,
    minStockAlert: p.min_stock_alert ?? p.minStockAlert ?? 5,
    category: p.category,
    unit: p.unit || 'pièce',
    costPrice: (p.cost_price ?? p.costPrice) === null || (p.cost_price ?? p.costPrice) === undefined ? null : Number(p.cost_price ?? p.costPrice),
    supplier: p.supplier ?? null,
    imageUrl: p.image_url ?? p.imageUrl ?? null,
    isListed: p.is_listed ?? p.isListed ?? false,
    orderPhone: p.order_phone ?? p.orderPhone ?? null,
    isActive: p.is_active ?? p.isActive ?? true,
    createdAt: p.created_at || p.createdAt,
    updatedAt: p.updated_at || p.updatedAt,
  };
}

export function useProducts() {
  const { user, isOnline } = useOfflineAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<Product[]> => {
    if (!user) return [];
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .order('name', { ascending: true });
    if (error) throw error;
    const mapped = (data || []).map(mapFromDB);
    const queue = (await getSyncQueue()).filter(q => q.data.userId === user.id);
    const pendingCredits = queue.filter(q => q.type === 'debt' && q.action === 'create' && q.data.creditItem?.kind === 'product');
    const committedIds = new Set<string>();
    const pendingAdditions = queue.filter(q => q.type === 'debt' && q.data.creditAddition?.item.kind === 'product');
    const committedAdditions = new Set<string>();
    if (pendingAdditions.length) {
      const committed = await supabase.from('debt_history').select('id').eq('user_id', user.id).in('id', pendingAdditions.map(q => q.data.creditAddition.operationId));
      if (committed.error) throw committed.error;
      committed.data?.forEach(h => committedAdditions.add(h.id));
    }
    if (pendingCredits.length) {
      const committed = await supabase.from('debts').select('id').eq('user_id', user.id).in('id', pendingCredits.map(q => q.data.id));
      if (committed.error) throw committed.error;
      committed.data?.forEach(d => committedIds.add(d.id));
    }
    const merged = new Map(mapped.map(p => [p.id, p]));
    for (const q of queue) {
      if (q.type === 'product') {
        if (q.action === 'delete') merged.delete(q.data.id);
        else merged.set(q.data.id, mapFromDB(q.data));
      } else if (q.type === 'debt' && q.action === 'create' && q.data.creditItem?.kind === 'product' && !committedIds.has(q.data.id)) {
        const p = merged.get(q.data.creditItem.id);
        if (p) merged.set(p.id, { ...p, quantityInStock: Math.max(0, p.quantityInStock - q.data.creditItem.quantity) });
      } else if (q.type === 'debt' && q.data.creditAddition?.item.kind === 'product' && !committedAdditions.has(q.data.creditAddition.operationId)) {
        const item = q.data.creditAddition.item;
        const p = merged.get(item.id);
        if (p) merged.set(p.id, { ...p, quantityInStock: Math.max(0, p.quantityInStock - item.quantity) });
      }
    }
    const result = [...merged.values()];
    await bulkSaveProducts(result);
    return result;
  }, [user]);

  const fetchProducts = useCallback(async () => {
    if (!user?.id) { setProducts([]); setLoading(false); return; }
    setLoading(true);
    try {
      const local = await getProductsOffline(user.id);
      if (local.length > 0) setProducts(local.map(mapFromDB));

      if (isOnline && !user.isOffline) {
        try {
          const cloud = await fetchFromCloud();
          setProducts(cloud);
        } catch { console.log('Using local products'); }
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, fetchFromCloud]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const createProduct = async (data: Omit<Product, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.id) { toast.error('Vous devez être connecté'); return null; }

    const newProduct: Product = {
      ...data,
      id: crypto.randomUUID(),
      userId: user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveProductOffline(newProduct);
      setProducts(prev => [...prev, newProduct].sort((a, b) => a.name.localeCompare(b.name)));

      if (isOnline && !user.isOffline) {
        try {
          const imageUrl = await uploadProductImage(data.imageUrl, user.id);
          const { error } = await supabase.from('products').insert({
            id: newProduct.id, user_id: user.id,
            name: data.name, description: data.description || null, sku: data.sku || null,
            price: data.price, currency: data.currency,
            quantity_in_stock: data.quantityInStock, min_stock_alert: data.minStockAlert,
            category: data.category || null, unit: data.unit, is_active: data.isActive,
            cost_price: data.costPrice ?? null, supplier: data.supplier || null,
            image_url: imageUrl, is_listed: data.isListed ?? false, order_phone: data.orderPhone || null,
          });
          if (error) throw error;
          newProduct.imageUrl = imageUrl;
          await saveProductOffline(newProduct);
          setProducts(prev => prev.map(p => p.id === newProduct.id ? { ...newProduct } : p));
        } catch (e) { await addToSyncQueue('product', 'create', newProduct); }
      } else {
        await addToSyncQueue('product', 'create', newProduct);
      }

      toast.success('Produit ajouté!');
      return newProduct;
    } catch (error) {
      console.error('Error creating product:', error);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const updateProduct = async (id: string, data: Partial<Product>) => {
    const existing = products.find(p => p.id === id);
    if (!existing) return false;

    const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };

    try {
      await saveProductOffline(updated);
      setProducts(prev => prev.map(p => p.id === id ? updated : p));

      if (isOnline && !user?.isOffline) {
        try {
          const updateData: any = {};
          if (data.name !== undefined) updateData.name = data.name;
          if (data.description !== undefined) updateData.description = data.description;
          if (data.sku !== undefined) updateData.sku = data.sku;
          if (data.price !== undefined) updateData.price = data.price;
          if (data.currency !== undefined) updateData.currency = data.currency;
          if (data.quantityInStock !== undefined) updateData.quantity_in_stock = data.quantityInStock;
          if (data.minStockAlert !== undefined) updateData.min_stock_alert = data.minStockAlert;
          if (data.category !== undefined) updateData.category = data.category;
          if (data.unit !== undefined) updateData.unit = data.unit;
          if (data.isActive !== undefined) updateData.is_active = data.isActive;
          if (data.costPrice !== undefined) updateData.cost_price = data.costPrice;
          if (data.supplier !== undefined) updateData.supplier = data.supplier || null;
          if (data.imageUrl !== undefined) {
            updateData.image_url = await uploadProductImage(data.imageUrl, existing.userId);
            updated.imageUrl = updateData.image_url;
          }
          if (data.isListed !== undefined) updateData.is_listed = data.isListed;
          if (data.orderPhone !== undefined) updateData.order_phone = data.orderPhone;
          const { error } = await supabase.from('products').update(updateData).eq('id', id);
          if (error) throw error;
          await saveProductOffline(updated);
          setProducts(prev => prev.map(p => p.id === id ? { ...updated } : p));
        } catch (e) { await addToSyncQueue('product', 'update', updated); }
      } else {
        await addToSyncQueue('product', 'update', updated);
      }

      toast.success('Produit mis à jour');
      return true;
    } catch (error) {
      console.error('Error updating product:', error);
      toast.error('Erreur lors de la mise à jour');
      return false;
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await deleteProductOffline(id);
      setProducts(prev => prev.filter(p => p.id !== id));

      if (isOnline && !user?.isOffline) {
        try {
          await supabase.from('products').update({ deleted_at: new Date().toISOString() }).eq('id', id);
        } catch (e) { await addToSyncQueue('product', 'delete', { id }); }
      } else {
        await addToSyncQueue('product', 'delete', { id });
      }

      toast.success('Produit supprimé');
      return true;
    } catch (error) {
      console.error('Error deleting product:', error);
      toast.error('Erreur lors de la suppression');
      return false;
    }
  };

  const adjustStock = async (id: string, quantityChange: number) => {
    const product = products.find(p => p.id === id);
    if (!product) return false;
    const newQuantity = product.quantityInStock + quantityChange;
    if (newQuantity < 0) { toast.error('Stock insuffisant'); return false; }
    return updateProduct(id, { quantityInStock: newQuantity });
  };

  const getLowStockProducts = () => products.filter(p => p.isActive && p.quantityInStock <= p.minStockAlert);

  return { products, loading, createProduct, updateProduct, deleteProduct, adjustStock, getLowStockProducts, refetch: fetchProducts };
}
