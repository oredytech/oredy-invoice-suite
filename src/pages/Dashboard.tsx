import { Link } from 'react-router-dom';
import { DollarSign, AlertCircle, TrendingUp, FileText } from 'lucide-react';
import { useInvoices } from '@/hooks/useInvoices';

export default function Dashboard() {
  const { invoices, loading, getStats } = useInvoices();
  const stats = getStats();

  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Tableau de bord</h1>
          <p className="text-muted-foreground mt-1">
            Bienvenue sur le système de facturation Oredy Technologies
          </p>
        </div>
        <Link
          to="/create"
          className="btn-oredy inline-flex items-center gap-2 px-4 py-2 rounded-lg"
        >
          <FileText className="w-4 h-4" /> Nouvelle facture
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          {
            title: 'Total Facturé',
            value: `${stats.totalInvoiced.toLocaleString()} USD`,
            icon: DollarSign,
          },
          {
            title: 'Factures Impayées',
            value: `${stats.unpaidInvoices.toLocaleString()} USD`,
            icon: AlertCircle,
          },
          {
            title: 'Revenus Mensuels',
            value: `${stats.monthlyRevenue.toLocaleString()} USD`,
            icon: TrendingUp,
          },
          {
            title: 'Total Documents',
            value: stats.totalDocuments.toString(),
            icon: FileText,
          },
        ].map((stat) => (
          <div key={stat.title} className="stat-card">
            <div className="p-3 rounded-xl bg-primary/10 text-primary w-fit mb-4">
              <stat.icon className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
            <p className="text-2xl font-bold text-foreground">{stat.value}</p>
          </div>
        ))}
      </div>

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
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                    N°
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                    Client
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                    Montant
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                    Statut
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-border hover:bg-muted/50">
                    <td className="py-4 px-4 font-mono text-sm">{inv.invoiceNumber}</td>
                    <td className="py-4 px-4 font-medium">{inv.clientName}</td>
                    <td className="py-4 px-4 font-semibold">
                      {inv.total.toLocaleString()} {inv.currency}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`status-badge ${
                          inv.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'
                        }`}
                      >
                        {inv.paymentStatus === 'paid' ? 'Payé' : 'À payer'}
                      </span>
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
            <Link to="/create" className="btn-oredy inline-block mt-4 px-4 py-2 rounded-lg">
              Créer votre première facture
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
