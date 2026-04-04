import { usePermissions } from '@/hooks/usePermissions';
import { AccessDenied } from './AccessControl';

interface FeatureGuardProps {
  feature: string;
  children: React.ReactNode;
}

export default function FeatureGuard({ feature, children }: FeatureGuardProps) {
  const { canAccess } = usePermissions();

  if (!canAccess(feature)) {
    return <AccessDenied feature={feature} />;
  }

  return <>{children}</>;
}
