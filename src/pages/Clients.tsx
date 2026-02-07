import ClientsManager from '@/components/clients/ClientsManager';

export default function Clients() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground">Carnet d'adresses</h1>
        <p className="text-muted-foreground mt-1 text-sm md:text-base">
          Gérez vos clients et consultez leur historique de transactions
        </p>
      </div>
      <ClientsManager />
    </div>
  );
}
