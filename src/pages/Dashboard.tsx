import { DollarSign, FileText, AlertCircle, TrendingUp } from 'lucide-react';
import { StatCard } from '@/components/dashboard/StatCard';
import { useInvoices } from '@/hooks/useInvoices';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

const Dashboard = () => {
  const { invoices, getStats } = useInvoices();
  const stats = getStats();

  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Tableau de bord</h1>
          <p className="text-muted-foreground mt-1">
            Bienvenue sur le système de facturation Oredy Technologies
          </p>
        </div>
        <Link to="/create">
          <Button className="btn-oredy gap-2">
            <FileText className="w-4 h-4" />
            Nouvelle facture
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Facturé"
          value={`${stats.totalInvoiced.toLocaleString()} USD`}
          icon={<DollarSign className="w-6 h-6" />}
          variant="primary"
        />
        <StatCard
          title="Factures Impayées"
          value={`${stats.unpaidInvoices.toLocaleString()} USD`}
          icon={<AlertCircle className="w-6 h-6" />}
          variant="warning"
        />
        <StatCard
          title="Revenus Mensuels"
          value={`${stats.monthlyRevenue.toLocaleString()} USD`}
          icon={<TrendingUp className="w-6 h-6" />}
          variant="success"
        />
        <StatCard
          title="Total Documents"
          value={stats.totalDocuments}
          icon={<FileText className="w-6 h-6" />}
          subtitle="Factures, proforma, reçus"
        />
      </div>

      {/* Recent Invoices */}
      <div className="bg-card rounded-xl border shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-foreground">Documents récents</h2>
          <Link to="/history" className="text-primary hover:underline text-sm font-medium">
            Voir tout →
          </Link>
        </div>

        {recentInvoices.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">N°</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Client</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Type</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Montant</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Statut</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Date</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map((invoice) => (
                  <tr key={invoice.id} className="border-b border-border hover:bg-muted/50 transition-colors">
                    <td className="py-4 px-4 font-mono text-sm">{invoice.invoiceNumber}</td>
                    <td className="py-4 px-4 font-medium">{invoice.clientName}</td>
                    <td className="py-4 px-4 capitalize">{invoice.documentType}</td>
                    <td className="py-4 px-4 font-semibold">{invoice.total} {invoice.currency}</td>
                    <td className="py-4 px-4">
                      <span className={`status-badge ${invoice.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`}>
                        {invoice.paymentStatus === 'paid' ? 'Payé' : 'À payer'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-muted-foreground text-sm">
                      {new Date(invoice.createdAt).toLocaleDateString('fr-FR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">Aucun document créé pour le moment</p>
            <Link to="/create">
              <Button className="btn-oredy mt-4">
                Créer votre première facture
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
