import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';

export interface StockMovement {
  id: string;
  userId: string;
  productId: string;
  movementType: 'entry' | 'exit' | 'adjustment';
  quantity: number;
  previousStock: number;
  newStock: number;
  referenceType?: string;
  referenceId?: string;
  reason?: string;
  createdAt: string;
  // joined
  productName?: string;
}

export function useStockMovements() {
  const { user } = useOfflineAuth();
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMovements = useCallback(async () => {
    if (!user?.id) { setMovements([]); setLoading(false); return; }
    try {
      const { data, error } = await supabase
        .from('stock_movements')
        .select('*, products(name)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      setMovements((data || []).map((r: any) => ({
        id: r.id,
        userId: r.user_id,
        productId: r.product_id,
        movementType: r.movement_type,
        quantity: r.quantity,
        previousStock: r.previous_stock,
        newStock: r.new_stock,
        referenceType: r.reference_type,
        referenceId: r.reference_id,
        reason: r.reason,
        createdAt: r.created_at,
        productName: r.products?.name,
      })));
    } catch (e) {
      console.error('Error fetching stock movements:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { fetchMovements(); }, [fetchMovements]);

  const logMovement = async (data: {
    productId: string;
    movementType: 'entry' | 'exit' | 'adjustment';
    quantity: number;
    previousStock: number;
    newStock: number;
    referenceType?: string;
    referenceId?: string;
    reason?: string;
  }) => {
    if (!user?.id) return;
    try {
      await supabase.from('stock_movements').insert({
        user_id: user.id,
        product_id: data.productId,
        movement_type: data.movementType,
        quantity: data.quantity,
        previous_stock: data.previousStock,
        new_stock: data.newStock,
        reference_type: data.referenceType || null,
        reference_id: data.referenceId || null,
        reason: data.reason || null,
      });
    } catch (e) {
      console.error('Error logging stock movement:', e);
    }
  };

  return { movements, loading, logMovement, refetch: fetchMovements };
}
