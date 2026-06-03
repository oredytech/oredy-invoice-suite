import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface TeamMember {
  id: string;
  ownerId: string;
  memberEmail: string;
  memberUserId: string | null;
  role: string;
  permissions: Record<string, string>;
  isActive: boolean;
  invitedAt: string;
  acceptedAt: string | null;
  invitationToken: string | null;
  invitationAccepted: boolean;
  createdAt: string;
  updatedAt: string;
}

export const FEATURES = [
  { key: 'clients', label: 'Clients', icon: '👥' },
  { key: 'products', label: 'Produits & Stock', icon: '📦' },
  { key: 'invoices', label: 'Factures & Documents', icon: '📄' },
  { key: 'templates', label: 'Modèles', icon: '🎨' },
  { key: 'contracts', label: 'Contrats', icon: '📝' },
  { key: 'debts', label: 'Dettes & Créances', icon: '💰' },
  { key: 'subscriptions', label: 'Abonnements', icon: '🔄' },
  { key: 'services', label: 'Catalogue Services', icon: '🛠️' },
  { key: 'reports', label: 'Rapports', icon: '📊' },
  { key: 'stock', label: 'Stock', icon: '📋' },
  { key: 'settings', label: 'Paramètres', icon: '⚙️' },
] as const;

export const PERMISSION_LEVELS = [
  { value: 'none', label: 'Aucun accès', color: 'text-destructive' },
  { value: 'read', label: 'Lecture seule', color: 'text-amber-600' },
  { value: 'write', label: 'Lecture & Modification', color: 'text-green-600' },
] as const;

const DEFAULT_PERMISSIONS: Record<string, string> = {
  clients: 'read', products: 'read', invoices: 'read', templates: 'none',
  contracts: 'read', debts: 'read', subscriptions: 'read', reports: 'read',
  settings: 'none', stock: 'read', services: 'read',
};

function mapMember(row: any): TeamMember {
  return {
    id: row.id,
    ownerId: row.owner_id,
    memberEmail: row.member_email,
    memberUserId: row.member_user_id,
    role: row.role,
    permissions: row.permissions || DEFAULT_PERMISSIONS,
    isActive: row.is_active,
    invitedAt: row.invited_at,
    acceptedAt: row.accepted_at,
    invitationToken: row.invitation_token || null,
    invitationAccepted: row.invitation_accepted || false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function useTeamMembers() {
  const { user, isOnline } = useOfflineAuth();
  const cacheKey = user ? `facelect_team_members_${user.id}` : null;
  const membershipsKey = user ? `facelect_team_memberships_${user.id}` : null;

  const loadCachedMembers = (): TeamMember[] => {
    if (!cacheKey) return [];
    try { const raw = localStorage.getItem(cacheKey); return raw ? JSON.parse(raw) : []; } catch { return []; }
  };
  const loadCachedMemberships = (): TeamMember[] => {
    if (!membershipsKey) return [];
    try { const raw = localStorage.getItem(membershipsKey); return raw ? JSON.parse(raw) : []; } catch { return []; }
  };

  const [members, setMembers] = useState<TeamMember[]>(loadCachedMembers);
  const [myMemberships, setMyMemberships] = useState<TeamMember[]>(loadCachedMemberships);
  const [loading, setLoading] = useState(true);

  const getCloudIdentity = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    return {
      id: data.user?.id || user?.id,
      email: data.user?.email || user?.email || '',
    };
  }, [user]);

  const fetchMembers = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    // Always hydrate from cache first so old members show immediately
    if (cacheKey) {
      try { const raw = localStorage.getItem(cacheKey); if (raw) setMembers(JSON.parse(raw)); } catch {}
    }
    if (membershipsKey) {
      try { const raw = localStorage.getItem(membershipsKey); if (raw) setMyMemberships(JSON.parse(raw)); } catch {}
    }
    // Try fetching from cloud whenever we're online — the supabase client may still
    // have a valid session even if the hybrid user is flagged offline.
    if (!isOnline) { setLoading(false); return; }
    try {
      const cloudIdentity = await getCloudIdentity();
      if (!cloudIdentity.id) { setLoading(false); return; }
      // Fetch team members I own
      const { data: owned, error: ownedError } = await supabase
        .from('team_members')
        .select('*')
        .eq('owner_id', cloudIdentity.id)
        .order('created_at', { ascending: false });
      if (ownedError) throw ownedError;
      const ownedMapped = (owned || []).map(mapMember);
      setMembers(ownedMapped);
      if (cacheKey) { try { localStorage.setItem(cacheKey, JSON.stringify(ownedMapped)); } catch {} }

      // Fetch teams I belong to
      const { data: memberships, error: membershipsError } = await supabase
        .from('team_members')
        .select('*')
        .eq('member_email', cloudIdentity.email)
        .eq('is_active', true);
      if (membershipsError) throw membershipsError;
      const membershipsMapped = (memberships || []).map(mapMember);
      setMyMemberships(membershipsMapped);
      if (membershipsKey) { try { localStorage.setItem(membershipsKey, JSON.stringify(membershipsMapped)); } catch {} }
    } catch (err) {
      console.error('Error fetching team:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, cacheKey, membershipsKey, getCloudIdentity]);

  useEffect(() => { fetchMembers(); }, [fetchMembers]);

  const addMember = async (email: string, role: string = 'viewer', permissions?: Record<string, string>) => {
    if (!user || !isOnline) { toast.error('Connexion requise'); return; }
    if (email === user.email) { toast.error('Vous ne pouvez pas vous ajouter vous-même'); return; }
    
    try {
      const cloudIdentity = await getCloudIdentity();
      if (!cloudIdentity.id) { toast.error('Veuillez vous reconnecter'); return; }
      // Auto-accept: no invitation flow, member is active immediately.
      const { error } = await supabase.from('team_members').insert({
        owner_id: cloudIdentity.id,
        member_email: email,
        role,
        permissions: permissions || DEFAULT_PERMISSIONS,
        is_active: true,
        invitation_accepted: true,
        accepted_at: new Date().toISOString(),
      });
      if (error) {
        if (error.code === '23505') toast.error('Ce membre existe déjà dans votre équipe');
        else throw error;
        return;
      }
      toast.success(`${email} ajouté à l'équipe. Un email d'information lui sera envoyé.`);
      // Best-effort notification (non-blocking, no-op if function not deployed)
      try {
        await supabase.functions.invoke('notify-team-member', {
          body: {
            ownerEmail: cloudIdentity.email,
            memberEmail: email,
            role,
            loginUrl: window.location.origin + '/login',
          },
        });
      } catch {}
      await fetchMembers();
    } catch (err) {
      console.error('Error adding member:', err);
      toast.error("Erreur lors de l'ajout du membre");
    }
  };

  const resendConnectionEmail = async (member: TeamMember) => {
    if (!user || !isOnline) { toast.error('Connexion requise'); return; }
    try {
      const cloudIdentity = await getCloudIdentity();
      const { error } = await supabase.functions.invoke('notify-team-member', {
        body: {
          memberId: member.id,
          ownerEmail: cloudIdentity.email,
          memberEmail: member.memberEmail,
          role: member.role,
          loginUrl: window.location.origin + '/login',
        },
      });
      if (error) throw error;
      toast.success(`Email de connexion renvoyé à ${member.memberEmail}`);
    } catch (err) {
      console.error('Error resending team email:', err);
      toast.error("Impossible d'envoyer l'email pour le moment");
    }
  };

  const updateMember = async (id: string, data: { role?: string; permissions?: Record<string, string>; isActive?: boolean }) => {
    if (!user || !isOnline) return;
    try {
      const updateData: any = {};
      if (data.role !== undefined) updateData.role = data.role;
      if (data.permissions !== undefined) updateData.permissions = data.permissions;
      if (data.isActive !== undefined) updateData.is_active = data.isActive;
      
      const { error } = await supabase.from('team_members').update(updateData).eq('id', id);
      if (error) throw error;
      toast.success('Membre mis à jour');
      await fetchMembers();
    } catch (err) {
      console.error('Error updating member:', err);
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const removeMember = async (id: string) => {
    if (!user || !isOnline) return;
    try {
      const { error } = await supabase.from('team_members').delete().eq('id', id);
      if (error) throw error;
      toast.success('Membre retiré');
      await fetchMembers();
    } catch (err) {
      console.error('Error removing member:', err);
      toast.error('Erreur lors de la suppression');
    }
  };

  // Check if current user has permission for a feature
  const hasPermission = (feature: string, level: 'read' | 'write' = 'read'): boolean => {
    if (!user) return false;
    // Owner always has full access
    if (myMemberships.length === 0 && members.length >= 0) return true;
    
    // Check memberships
    for (const m of myMemberships) {
      const perm = m.permissions[feature];
      if (level === 'read' && (perm === 'read' || perm === 'write')) return true;
      if (level === 'write' && perm === 'write') return true;
    }
    return true; // Default: owner of their own data
  };

  return { members, myMemberships, loading, addMember, updateMember, removeMember, resendConnectionEmail, hasPermission, refetch: fetchMembers };
}
