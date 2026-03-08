import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Client, ClientWithStats } from '@/types/client';
import { toast } from 'sonner';

export function useClients() {
  const { user } = useOfflineAuth();
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchClients = useCallback(async () => {
    if (!user?.id) {
      setClients([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      
      // Fetch clients
      const { data: clientsData, error: clientsError } = await supabase
        .from('clients')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('name', { ascending: true });

      if (clientsError) throw clientsError;

      // Fetch invoices for stats
      const { data: invoicesData, error: invoicesError } = await supabase
        .from('invoices')
        .select('client_name, total, payment_status, invoice_date')
        .eq('user_id', user.id);

      if (invoicesError) throw invoicesError;

      // Calculate stats per client
      const clientsWithStats: ClientWithStats[] = (clientsData || []).map(client => {
        const clientInvoices = invoicesData?.filter(inv => 
          inv.client_name.toLowerCase() === client.name.toLowerCase()
        ) || [];
        
        return {
          id: client.id,
          userId: client.user_id,
          name: client.name,
          email: client.email,
          phone: client.phone,
          address: client.address,
          city: client.city,
          country: client.country,
          postalCode: client.postal_code,
          taxNumber: client.tax_number,
          website: client.website,
          notes: client.notes,
          createdAt: client.created_at,
          updatedAt: client.updated_at,
          totalInvoices: clientInvoices.length,
          totalAmount: clientInvoices.reduce((sum, inv) => sum + (inv.total || 0), 0),
          unpaidAmount: clientInvoices
            .filter(inv => inv.payment_status === 'unpaid')
            .reduce((sum, inv) => sum + (inv.total || 0), 0),
          lastInvoiceDate: clientInvoices.length > 0 
            ? clientInvoices.sort((a, b) => 
                new Date(b.invoice_date).getTime() - new Date(a.invoice_date).getTime()
              )[0].invoice_date
            : undefined,
        };
      });

      setClients(clientsWithStats);
    } catch (error) {
      console.error('Error fetching clients:', error);
      toast.error('Erreur lors du chargement des clients');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const createClient = async (clientData: Omit<Client, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.id) {
      toast.error('Vous devez être connecté');
      return null;
    }

    try {
      const { data, error } = await supabase
        .from('clients')
        .insert({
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
        })
        .select()
        .single();

      if (error) throw error;

      toast.success('Client créé avec succès');
      await fetchClients();
      return data;
    } catch (error) {
      console.error('Error creating client:', error);
      toast.error('Erreur lors de la création du client');
      return null;
    }
  };

  const updateClient = async (id: string, clientData: Partial<Client>) => {
    try {
      const { error } = await supabase
        .from('clients')
        .update({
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
        })
        .eq('id', id);

      if (error) throw error;

      toast.success('Client mis à jour');
      await fetchClients();
      return true;
    } catch (error) {
      console.error('Error updating client:', error);
      toast.error('Erreur lors de la mise à jour');
      return false;
    }
  };

  const deleteClient = async (id: string) => {
    try {
      const { error } = await supabase
        .from('clients')
        .update({ deleted_at: new Date().toISOString() } as any)
        .eq('id', id);

      if (error) throw error;

      toast.success('Client supprimé');
      await fetchClients();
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

  return {
    clients,
    loading,
    createClient,
    updateClient,
    deleteClient,
    getClientByName,
    refetch: fetchClients,
  };
}
