import { useMemo } from 'react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useTeamMembers } from '@/hooks/useTeamMembers';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { getSectorConfig, isFeatureEnabled, isNavItemVisible } from '@/config/sectors';

export function usePermissions() {
  const { user } = useOfflineAuth();
  const { myMemberships, hasPermission } = useTeamMembers();
  const { profile } = useOfflineProfile();

  const sector = useMemo(() => {
    return (profile as any)?.sector || null;
  }, [profile]);

  const sectorConfig = useMemo(() => getSectorConfig(sector), [sector]);

  const canAccess = (feature: string): boolean => {
    // Check sector first
    if (!isFeatureEnabled(sector, feature)) return false;
    // Then check team permissions
    return hasPermission(feature, 'read');
  };

  const canWrite = (feature: string): boolean => {
    if (!isFeatureEnabled(sector, feature)) return false;
    return hasPermission(feature, 'write');
  };

  const isNavVisible = (path: string): boolean => {
    return isNavItemVisible(sector, path);
  };

  // Check if user is a team member (not owner)
  const isTeamMember = myMemberships.length > 0;

  return {
    sector,
    sectorConfig,
    canAccess,
    canWrite,
    isNavVisible,
    isTeamMember,
  };
}
