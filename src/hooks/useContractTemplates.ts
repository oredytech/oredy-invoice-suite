import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface ContractTemplate {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  category?: string | null;
  content: string;
  customVariables: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function mapTpl(row: any): ContractTemplate {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    category: row.category,
    content: row.content || '',
    customVariables: Array.isArray(row.custom_variables) ? row.custom_variables : [],
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function useContractTemplates() {
  const { user, isOnline } = useOfflineAuth();
  const [templates, setTemplates] = useState<ContractTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTemplates = useCallback(async () => {
    if (!user || !isOnline || user.isOffline) { setTemplates([]); setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('contract_templates' as any)
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTemplates(((data as any[]) || []).map(mapTpl));
    } catch (err) {
      console.error('Error fetching contract templates:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline]);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const createTemplate = async (data: Partial<ContractTemplate>): Promise<string | null> => {
    if (!user) return null;
    try {
      const { data: row, error } = await supabase
        .from('contract_templates' as any)
        .insert({
          user_id: user.id,
          title: data.title || 'Nouveau modèle',
          description: data.description || null,
          category: data.category || null,
          content: data.content || '',
          custom_variables: data.customVariables || [],
          is_active: data.isActive ?? true,
        })
        .select()
        .single();
      if (error) throw error;
      const mapped = mapTpl(row);
      setTemplates(prev => [mapped, ...prev]);
      toast.success('Modèle créé');
      return mapped.id;
    } catch (err: any) {
      console.error('Error creating template:', err);
      toast.error(err.message || 'Erreur');
      return null;
    }
  };

  const updateTemplate = async (id: string, data: Partial<ContractTemplate>) => {
    try {
      const upd: any = {};
      if (data.title !== undefined) upd.title = data.title;
      if (data.description !== undefined) upd.description = data.description;
      if (data.category !== undefined) upd.category = data.category;
      if (data.content !== undefined) upd.content = data.content;
      if (data.customVariables !== undefined) upd.custom_variables = data.customVariables;
      if (data.isActive !== undefined) upd.is_active = data.isActive;
      const { error } = await supabase.from('contract_templates' as any).update(upd).eq('id', id);
      if (error) throw error;
      setTemplates(prev => prev.map(t => t.id === id ? { ...t, ...data } as ContractTemplate : t));
      toast.success('Modèle mis à jour');
    } catch (err) {
      console.error('Error updating template:', err);
      toast.error('Erreur');
    }
  };

  const deleteTemplate = async (id: string) => {
    try {
      const { error } = await supabase.from('contract_templates' as any).delete().eq('id', id);
      if (error) throw error;
      setTemplates(prev => prev.filter(t => t.id !== id));
      toast.success('Modèle supprimé');
    } catch (err) {
      console.error('Error deleting template:', err);
      toast.error('Erreur');
    }
  };

  return { templates, loading, createTemplate, updateTemplate, deleteTemplate, refetch: fetchTemplates };
}