import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import { DEFAULT_ROLE_PRESETS, normalizePermissions, type Permissions, type TeamRole } from '@/lib/teamRoles';

const mapRole = (r: any): TeamRole => ({
  id: r.id,
  ownerId: r.owner_id,
  name: r.name,
  description: r.description,
  permissions: normalizePermissions(r.permissions),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Team role categories are shared online data; a per-user cache keeps them visible offline. */
export function useTeamRoles() {
  const { user, isOnline } = useOfflineAuth();
  const cacheKey = user ? `facelect_team_roles_${user.id}` : null;
  const [roles, setRoles] = useState<TeamRole[]>(() => {
    if (!cacheKey) return [];
    try { return JSON.parse(localStorage.getItem(cacheKey) || '[]'); } catch { return []; }
  });
  const [loading, setLoading] = useState(true);

  const store = useCallback((list: TeamRole[]) => {
    setRoles(list);
    if (cacheKey) { try { localStorage.setItem(cacheKey, JSON.stringify(list)); } catch { /* quota */ } }
  }, [cacheKey]);

  const ownerId = useCallback(async () => (await supabase.auth.getUser()).data.user?.id || user?.id, [user]);

  const fetchRoles = useCallback(async () => {
    if (!user || !isOnline) { setLoading(false); return; }
    try {
      const id = await ownerId();
      const { data, error } = await supabase.from('team_roles').select('*').eq('owner_id', id!).order('created_at');
      if (error) throw error;
      store((data || []).map(mapRole));
    } catch (e) {
      console.error('Error fetching team roles:', e);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, ownerId, store]);

  useEffect(() => { void fetchRoles(); }, [fetchRoles]);

  const saveRole = async (input: { id?: string; name: string; description?: string | null; permissions: Permissions }) => {
    if (!isOnline) { toast.error('Connexion requise pour gérer les catégories'); return null; }
    const payload = { name: input.name.trim(), description: input.description?.trim() || null, permissions: normalizePermissions(input.permissions) };
    try {
      if (input.id) {
        const { data, error } = await supabase.from('team_roles').update(payload).eq('id', input.id).select().single();
        if (error) throw error;
        store(roles.map(r => r.id === input.id ? mapRole(data) : r));
        toast.success('Catégorie mise à jour — les membres concernés ont reçu les nouveaux accès');
        return mapRole(data);
      }
      const { data, error } = await supabase.from('team_roles').insert({ ...payload, owner_id: (await ownerId())! }).select().single();
      if (error) throw error;
      store([...roles, mapRole(data)]);
      toast.success('Catégorie créée');
      return mapRole(data);
    } catch (e: any) {
      console.error('Error saving team role:', e);
      toast.error(e?.code === '23505' ? 'Une catégorie porte déjà ce nom' : "Impossible d'enregistrer la catégorie");
      return null;
    }
  };

  const deleteRole = async (id: string) => {
    if (!isOnline) { toast.error('Connexion requise'); return false; }
    const { error } = await supabase.from('team_roles').delete().eq('id', id);
    if (error) { toast.error('Impossible de supprimer la catégorie'); return false; }
    store(roles.filter(r => r.id !== id));
    toast.success('Catégorie supprimée');
    return true;
  };

  /** Adds the missing Administrateur / Éditeur / Lecteur categories. */
  const createDefaultRoles = async () => {
    if (!isOnline) { toast.error('Connexion requise'); return; }
    const existing = new Set(roles.map(r => r.name.trim().toLocaleLowerCase('fr')));
    const missing = DEFAULT_ROLE_PRESETS.filter(p => !existing.has(p.name.toLocaleLowerCase('fr')));
    if (!missing.length) return;
    const id = await ownerId();
    const { data, error } = await supabase.from('team_roles').insert(missing.map(p => ({ ...p, owner_id: id! }))).select();
    if (error) { toast.error('Impossible de créer les catégories'); return; }
    store([...roles, ...(data || []).map(mapRole)]);
    toast.success('Catégories Administrateur, Éditeur et Lecteur créées');
  };

  return { roles, loading, saveRole, deleteRole, createDefaultRoles, refetch: fetchRoles };
}
