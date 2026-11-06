import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Client, ClientWithStats } from '@/types/client';
import { toast } from 'sonner';
import {
  saveClientOffline,
  getClientsOffline,
  deleteClientOffline,
  bulkSaveClients,
  addToSyncQueue,
  getSyncQueue, reconcileClientMerge,
} from '@/lib/offlineDatabase';

export function useClients() {
  const { user, isOnline } = useOfflineAuth();
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [loading, setLoading] = useState(true);

  const mapClient = (c: any): Client => ({
    id: c.id,
    userId: c.user_id || c.userId,
    name: c.name,
    email: c.email,
    phone: c.phone,
    address: c.address,
    city: c.city,
    country: c.country,
    postalCode: c.postal_code || c.postalCode,
    taxNumber: c.tax_number || c.taxNumber,
    website: c.website,
    notes: c.notes,
    createdAt: c.created_at || c.createdAt,
    updatedAt: c.updated_at || c.updatedAt,
  });

  const fetchFromCloud = useCallback(async (): Promise<Client[]> => {
    if (!user) return [];
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .order('name', { ascending: true });
    if (error) throw error;
    const mapped = (data || []).map(mapClient);
    await bulkSaveClients(mapped);
    return mapped;
  }, [user]);

  const buildStats = useCallback(async (clientsList: Client[]): Promise<ClientWithStats[]> => {
    // Try to get invoice data for stats - works offline from IndexedDB invoices
    let invoicesData: any[] = [];
    if (isOnline && !user?.isOffline) {
      try {
        const { data } = await supabase
          .from('invoices')
          .select('client_name, total, payment_status, invoice_date')
          .eq('user_id', user?.id || '');
        invoicesData = data || [];
      } catch { /* ignore */ }
    }

    return clientsList.map(client => {
      const clientInvoices = invoicesData.filter(inv =>
        (inv.client_name || '').toLowerCase() === client.name.toLowerCase()
      );
      return {
        ...client,
        totalInvoices: clientInvoices.length,
        totalAmount: clientInvoices.reduce((s, i) => s + (i.total || 0), 0),
        unpaidAmount: clientInvoices.filter(i => i.payment_status === 'unpaid').reduce((s, i) => s + (i.total || 0), 0),
        lastInvoiceDate: clientInvoices.length > 0
          ? clientInvoices.sort((a, b) => new Date(b.invoice_date).getTime() - new Date(a.invoice_date).getTime())[0].invoice_date
          : undefined,
      };
    });
  }, [user, isOnline]);

  const fetchClients = useCallback(async () => {
    if (!user?.id) { setClients([]); setLoading(false); return; }
    setLoading(true);
    try {
      // Local first
      const local = await getClientsOffline(user.id);
      if (local.length > 0) {
        setClients(await buildStats(local.map(mapClient)));
      }

      // Cloud sync
      if (isOnline && !user.isOffline) {
        try {
          const cloud = await fetchFromCloud();
          setClients(await buildStats(cloud));
        } catch (e) {
          console.log('Using local clients due to cloud error');
        }
      }
    } catch (error) {
      console.error('Error fetching clients:', error);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, fetchFromCloud, buildStats]);

  useEffect(() => { fetchClients(); }, [fetchClients]);

  const createClient = async (clientData: Omit<Client, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.id) { toast.error('Vous devez être connecté'); return null; }

    const newClient: Client = {
      ...clientData,
      id: crypto.randomUUID(),
      userId: user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveClientOffline(newClient);
      setClients(prev => [...prev, { ...newClient, totalInvoices: 0, totalAmount: 0, unpaidAmount: 0 }]);

      if (isOnline && !user.isOffline) {
        try {
          await supabase.from('clients').insert({
            id: newClient.id,
            user_id: user.id,
            name: clientData.name,
            email: clientData.email,
            phone: clientData.phone,
            address: clientData.address,
            city: clientData.city,
            country: clientData.country,
            postal_code: clientData.postalCode,
            tax_number: clientData.taxNumber,
            website: clientData.website,
            notes: clientData.notes,
          });
        } catch (e) {
          await addToSyncQueue('client', 'create', newClient);
        }
      } else {
        await addToSyncQueue('client', 'create', newClient);
      }

      toast.success('Client créé avec succès');
      return newClient;
    } catch (error) {
      console.error('Error creating client:', error);
      toast.error('Erreur lors de la création du client');
      return null;
    }
  };

  const updateClient = async (id: string, clientData: Partial<Client>) => {
    const existing = clients.find(c => c.id === id);
    if (!existing) return false;

    const updated = { ...existing, ...clientData, updatedAt: new Date().toISOString() };

    try {
      await saveClientOffline(updated);
      setClients(prev => prev.map(c => c.id === id ? { ...c, ...updated } : c));

      if (isOnline && !user?.isOffline) {
        try {
          await supabase.from('clients').update({
            name: clientData.name,
            email: clientData.email,
            phone: clientData.phone,
            address: clientData.address,
            city: clientData.city,
            country: clientData.country,
            postal_code: clientData.postalCode,
            tax_number: clientData.taxNumber,
            website: clientData.website,
            notes: clientData.notes,
          }).eq('id', id);
        } catch (e) {
          await addToSyncQueue('client', 'update', updated);
        }
      } else {
        await addToSyncQueue('client', 'update', updated);
      }

      toast.success('Client mis à jour');
      return true;
    } catch (error) {
      console.error('Error updating client:', error);
      toast.error('Erreur lors de la mise à jour');
      return false;
    }
  };

  const deleteClient = async (id: string) => {
    try {
      await deleteClientOffline(id);
      setClients(prev => prev.filter(c => c.id !== id));

      if (isOnline && !user?.isOffline) {
        try {
          await supabase.from('clients').update({ deleted_at: new Date().toISOString() }).eq('id', id);
        } catch (e) {
          await addToSyncQueue('client', 'delete', { id });
        }
      } else {
        await addToSyncQueue('client', 'delete', { id });
      }

      toast.success('Client supprimé');
      return true;
    } catch (error) {
      console.error('Error deleting client:', error);
      toast.error('Erreur lors de la suppression');
      return false;
    }
  };

  const getClientByName = (name: string) => {
    return clients.find(c => c.name.toLowerCase() === name.toLowerCase());
  };

  const mergeClients = async (keepId: string, duplicateId: string, confirmed: boolean) => {
    if (!user || user.isOffline || !isOnline || !confirmed || keepId === duplicateId) {
      toast.error('Connexion et confirmation requises'); return false;
    }
    const keep = clients.find(c => c.id === keepId);
    if (!keep) return false;
    const queue = await getSyncQueue();
    if (queue.some(q => q.data?.userId === user.id || [keepId, duplicateId].includes(q.data?.id))) {
      toast.error('Synchronisez vos modifications avant de fusionner'); return false;
    }
    const { error } = await supabase.rpc('merge_clients', { p_keep: keepId, p_duplicate: duplicateId, p_confirm: confirmed });
    if (error) { toast.error(error.message); return false; }
    await reconcileClientMerge(user.id, keepId, duplicateId, keep.name);
    await fetchClients();
    toast.success('Clients fusionnés, documents conservés');
    return true;
  };
  return { clients, loading, createClient, updateClient, deleteClient, mergeClients, getClientByName, refetch: fetchClients };
}
