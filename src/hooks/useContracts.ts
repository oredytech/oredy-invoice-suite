import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Contract, ContractSignatory } from '@/types/contract';
import { toast } from 'sonner';
import {
  saveContractOffline,
  getContractsOffline,
  deleteContractOffline,
  bulkSaveContracts,
  addToSyncQueue,
} from '@/lib/offlineDatabase';

function mapContract(row: any): Contract {
  return {
    id: row.id,
    userId: row.user_id || row.userId,
    title: row.title,
    content: row.content,
    status: row.status,
    currency: row.currency,
    totalAmount: row.total_amount ?? row.totalAmount ?? 0,
    startDate: row.start_date || row.startDate,
    endDate: row.end_date || row.endDate,
    notes: row.notes,
    templateId: row.template_id || row.templateId,
    clientId: row.client_id || row.clientId,
    subscriptionId: row.subscription_id || row.subscriptionId,
    createdAt: row.created_at || row.createdAt,
    updatedAt: row.updated_at || row.updatedAt,
  };
}

function mapSignatory(row: any): ContractSignatory {
  return {
    id: row.id,
    contractId: row.contract_id || row.contractId,
    name: row.name,
    email: row.email,
    role: row.role,
    signedAt: row.signed_at || row.signedAt,
    signatureData: row.signature_data || row.signatureData,
    signingToken: row.signing_token || row.signingToken,
    status: row.status,
    createdAt: row.created_at || row.createdAt,
  };
}

export function useContracts() {
  const { user, isOnline } = useOfflineAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<Contract[]> => {
    if (!user) return [];
    const { data, error } = await supabase
      .from('contracts')
      .select('*')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .order('created_at', { ascending: false }).abortSignal(networkSignal());
    if (error) throw error;
    const mapped = (data || []).map(mapContract);
    await bulkSaveContracts(mapped);
    return mapped;
  }, [user?.id, user?.isOffline]);

  const fetchContracts = useCallback(async () => {
    if (!user?.id) { setContracts([]); setLoading(false); return; }
    try {
      await loadLocalFirst({
        key: `${user.id}:contracts`,
        readLocal: async () => {
          const local = await getContractsOffline(user.id);
          return await (local => local.map(mapContract))(local);
        },
        publish: setContracts,
        ready: () => setLoading(false),
        refresh: isOnline && !user.isOffline ? fetchFromCloud : undefined,
      });
    } catch (error) { console.error('Local contracts read failed:', error); }
  }, [user?.id, user?.isOffline, isOnline, fetchFromCloud]);

  useEffect(() => {
    void fetchContracts();
    if (!user) return;
    return watchLocalCache(`${user.id}:contracts`, async () => (await getContractsOffline(user.id)).map(mapContract), setContracts);
  }, [fetchContracts]);

  const createContract = async (data: Partial<Contract>): Promise<string | null> => {
    if (!user) return null;

    const newContract: Contract = {
      id: crypto.randomUUID(),
      userId: user.id,
      title: data.title || 'Nouveau contrat',
      content: data.content || '',
      status: (data.status as any) || 'draft',
      currency: data.currency || 'USD',
      totalAmount: data.totalAmount || 0,
      startDate: data.startDate,
      endDate: data.endDate,
      notes: data.notes,
      templateId: data.templateId,
      clientId: data.clientId,
      subscriptionId: data.subscriptionId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveContractOffline(newContract);
      setContracts(prev => [newContract, ...prev]);

      await addToSyncQueue('contract', 'create', newContract);

      toast.success('Contrat créé');
      return newContract.id;
    } catch (err) {
      console.error('Error creating contract:', err);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const updateContract = async (id: string, data: Partial<Contract>) => {
    const existing = contracts.find(c => c.id === id);
    if (!existing) return;

    const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };

    try {
      await saveContractOffline(updated);
      setContracts(prev => prev.map(c => c.id === id ? updated : c));

      await addToSyncQueue('contract', 'update', updated);

      toast.success('Contrat mis à jour');
    } catch (err) {
      console.error('Error updating contract:', err);
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const deleteContract = async (id: string) => {
    try {
      await deleteContractOffline(id);
      setContracts(prev => prev.filter(c => c.id !== id));

      await addToSyncQueue('contract', 'delete', { id, userId: user?.id });

      toast.success('Contrat supprimé');
    } catch (err) {
      console.error('Error deleting contract:', err);
      toast.error('Erreur lors de la suppression');
    }
  };

  // Signatories - these require online access for security (signing tokens)
  const getSignatories = async (contractId: string): Promise<ContractSignatory[]> => {
    if (!isOnline || user?.isOffline) return [];
    try {
      const { data, error } = await supabase
        .from('contract_signatories')
        .select('*')
        .eq('contract_id', contractId)
        .order('created_at', { ascending: true }).abortSignal(networkSignal());
      if (error) throw error;
      return (data || []).map(mapSignatory);
    } catch (err) {
      console.error('Error fetching signatories:', err);
      return [];
    }
  };

  const addSignatory = async (contractId: string, name: string, email: string, role: string = 'signatory') => {
    if (!isOnline || user?.isOffline) {
      toast.error('Les signataires nécessitent une connexion internet');
      return;
    }
    try {
      const { error } = await supabase
        .from('contract_signatories')
        .insert({ contract_id: contractId, name, email, role });
      if (error) {
        console.error('Supabase error adding signatory:', error);
        toast.error(`Erreur: ${error.message}`);
        return;
      }
      toast.success(`${name} ajouté comme signataire`);
    } catch (err) {
      console.error('Error adding signatory:', err);
      toast.error('Erreur lors de l\'ajout du signataire');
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
