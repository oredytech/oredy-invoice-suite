import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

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
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function useProducts() {
  const { user } = useOfflineAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    if (!user?.id) {
      setProducts([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('name', { ascending: true });

      if (error) throw error;

      setProducts(
        (data || []).map((p: any) => ({
          id: p.id,
          userId: p.user_id,
          name: p.name,
          description: p.description,
          sku: p.sku,
          price: p.price,
          currency: p.currency,
          quantityInStock: p.quantity_in_stock,
          minStockAlert: p.min_stock_alert,
          category: p.category,
          unit: p.unit,
          isActive: p.is_active,
          createdAt: p.created_at,
          updatedAt: p.updated_at,
        }))
      );
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const createProduct = async (data: Omit<Product, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.id) {
      toast.error('Vous devez être connecté');
      return null;
    }

    try {
      const { data: result, error } = await supabase
        .from('products')
        .insert({
          user_id: user.id,
          name: data.name,
          description: data.description || null,
          sku: data.sku || null,
          price: data.price,
          currency: data.currency,
          quantity_in_stock: data.quantityInStock,
          min_stock_alert: data.minStockAlert,
          category: data.category || null,
          unit: data.unit,
          is_active: data.isActive,
        })
        .select()
        .single();

      if (error) throw error;

      toast.success('Produit ajouté!');
      await fetchProducts();
      return result;
    } catch (error) {
      console.error('Error creating product:', error);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const updateProduct = async (id: string, data: Partial<Product>) => {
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

      const { error } = await supabase
        .from('products')
        .update(updateData)
        .eq('id', id);

      if (error) throw error;

      toast.success('Produit mis à jour');
      await fetchProducts();
      return true;
    } catch (error) {
      console.error('Error updating product:', error);
      toast.error('Erreur lors de la mise à jour');
      return false;
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      const { error } = await supabase
        .from('products')
        .update({ deleted_at: new Date().toISOString() } as any)
        .eq('id', id);

      if (error) throw error;

      toast.success('Produit supprimé');
      await fetchProducts();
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
    if (newQuantity < 0) {
      toast.error('Stock insuffisant');
      return false;
    }

    return updateProduct(id, { quantityInStock: newQuantity });
  };

  const getLowStockProducts = () => {
    return products.filter(p => p.isActive && p.quantityInStock <= p.minStockAlert);
  };

  return {
    products,
    loading,
    createProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    getLowStockProducts,
    refetch: fetchProducts,
  };
}
