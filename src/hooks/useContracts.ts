import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Contract, ContractSignatory } from '@/types/contract';
import { toast } from 'sonner';

export function useContracts() {
  const { user } = useOfflineAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchContracts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('contracts')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setContracts((data || []).map(mapContract));
    } catch (err) {
      console.error('Error fetching contracts:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchContracts(); }, [fetchContracts]);

  const createContract = async (data: Partial<Contract>): Promise<string | null> => {
    if (!user) return null;
    try {
      const { data: result, error } = await supabase
        .from('contracts')
        .insert({
          user_id: user.id,
          title: data.title || 'Nouveau contrat',
          content: data.content || '',
          status: data.status || 'draft',
          currency: data.currency || 'USD',
          total_amount: data.totalAmount || 0,
          start_date: data.startDate || null,
          end_date: data.endDate || null,
          notes: data.notes || null,
          template_id: data.templateId || null,
        })
        .select()
        .single();
      if (error) throw error;
      toast.success('Contrat créé');
      fetchContracts();
      return result.id;
    } catch (err) {
      console.error('Error creating contract:', err);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const updateContract = async (id: string, data: Partial<Contract>) => {
    try {
      const updateData: any = {};
      if (data.title !== undefined) updateData.title = data.title;
      if (data.content !== undefined) updateData.content = data.content;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.currency !== undefined) updateData.currency = data.currency;
      if (data.totalAmount !== undefined) updateData.total_amount = data.totalAmount;
      if (data.startDate !== undefined) updateData.start_date = data.startDate;
      if (data.endDate !== undefined) updateData.end_date = data.endDate;
      if (data.notes !== undefined) updateData.notes = data.notes;

      const { error } = await supabase.from('contracts').update(updateData).eq('id', id);
      if (error) throw error;
      toast.success('Contrat mis à jour');
      fetchContracts();
    } catch (err) {
      console.error('Error updating contract:', err);
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const deleteContract = async (id: string) => {
    try {
      const { error } = await supabase.from('contracts').update({ deleted_at: new Date().toISOString() } as any).eq('id', id);
      if (error) throw error;
      toast.success('Contrat supprimé');
      fetchContracts();
    } catch (err) {
      console.error('Error deleting contract:', err);
      toast.error('Erreur lors de la suppression');
    }
  };

  // Signatories
  const getSignatories = async (contractId: string): Promise<ContractSignatory[]> => {
    try {
      const { data, error } = await supabase
        .from('contract_signatories')
        .select('*')
        .eq('contract_id', contractId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data || []).map(mapSignatory);
    } catch (err) {
      console.error('Error fetching signatories:', err);
      return [];
    }
  };

  const addSignatory = async (contractId: string, name: string, email: string, role: string = 'signatory') => {
    try {
      const { error } = await supabase
        .from('contract_signatories')
        .insert({ contract_id: contractId, name, email, role });
      if (error) throw error;
      toast.success(`${name} ajouté comme signataire`);
    } catch (err) {
      console.error('Error adding signatory:', err);
      toast.error('Erreur');
    }
  };

  const removeSignatory = async (id: string) => {
    try {
      const { error } = await supabase.from('contract_signatories').delete().eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Error removing signatory:', err);
    }
  };

  return { contracts, loading, createContract, updateContract, deleteContract, getSignatories, addSignatory, removeSignatory, refetch: fetchContracts };
}

function mapContract(row: any): Contract {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    content: row.content,
    status: row.status,
    currency: row.currency,
    totalAmount: row.total_amount,
    startDate: row.start_date,
    endDate: row.end_date,
    notes: row.notes,
    templateId: row.template_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSignatory(row: any): ContractSignatory {
  return {
    id: row.id,
    contractId: row.contract_id,
    name: row.name,
    email: row.email,
    role: row.role,
    signedAt: row.signed_at,
    signatureData: row.signature_data,
    signingToken: row.signing_token,
    status: row.status,
    createdAt: row.created_at,
  };
}
