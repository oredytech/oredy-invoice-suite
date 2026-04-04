import { usePermissions } from '@/hooks/usePermissions';
import { Lock } from 'lucide-react';

interface AccessControlProps {
  feature: string;
  level?: 'read' | 'write';
  children: React.ReactNode;
  fallback?: React.ReactNode;
  /** If true, shows children but disabled */
  disableOnly?: boolean;
}

export function AccessControl({ feature, level = 'read', children, fallback, disableOnly }: AccessControlProps) {
  const { canAccess, canWrite } = usePermissions();

  const hasAccess = level === 'write' ? canWrite(feature) : canAccess(feature);

  if (!hasAccess) {
    if (disableOnly) {
      return <div className="opacity-50 pointer-events-none">{children}</div>;
    }
    return fallback ? <>{fallback}</> : null;
  }

  return <>{children}</>;
}

export function AccessDenied({ feature }: { feature: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
        <Lock className="w-8 h-8 text-destructive" />
      </div>
      <h2 className="text-xl font-bold text-foreground mb-2">Accès restreint</h2>
      <p className="text-muted-foreground max-w-md">
        Vous n'avez pas les droits nécessaires pour accéder à cette fonctionnalité.
        Contactez l'administrateur de votre équipe pour obtenir l'accès.
      </p>
    </div>
  );
}

export function WriteGuard({ feature, children }: { feature: string; children: React.ReactNode }) {
  const { canWrite } = usePermissions();
  
  if (!canWrite(feature)) {
    return <div className="opacity-50 pointer-events-none cursor-not-allowed" title="Lecture seule">{children}</div>;
  }

  return <>{children}</>;
}
