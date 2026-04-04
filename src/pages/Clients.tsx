import ClientsManager from '@/components/clients/ClientsManager';
import { AccessControl, AccessDenied, WriteGuard } from '@/components/auth/AccessControl';
import { usePermissions } from '@/hooks/usePermissions';

export default function Clients() {
  const { sectorConfig } = usePermissions();

  return (
    <AccessControl feature="clients" fallback={<AccessDenied feature="clients" />}>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            {sectorConfig?.clientLabel || 'Carnet d\'adresses'}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Gérez vos {(sectorConfig?.clientLabel || 'clients').toLowerCase()} et consultez leur historique
          </p>
        </div>
        <ClientsManager />
      </div>
    </AccessControl>
  );
}
