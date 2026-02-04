import { Link } from 'react-router-dom';
import { DollarSign, AlertCircle, TrendingUp, FileText, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const COLORS = ['#10B981', '#0EA5E9', '#F59E0B'];

export default function Dashboard() {
  const { isOnline, isSyncing, syncData } = useOfflineAuth();
  const {
    invoices,
    loading,
    getStats
  } = useOfflineInvoices();
  const stats = getStats();
  const recentInvoices = [...invoices].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  // Document type distribution
  const typeData = [{
    name: 'Factures',
    value: invoices.filter(i => i.documentType === 'facture').length
  }, {
    name: 'Proforma',
    value: invoices.filter(i => i.documentType === 'proforma').length
  }, {
    name: 'Reçus',
    value: invoices.filter(i => i.documentType === 'recu').length
  }].filter(d => d.value > 0);

  // Monthly revenue (last 6 months)
  const monthlyData = Array.from({
    length: 6
  }, (_, i) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - i));
    const month = date.toLocaleDateString('fr-FR', {
      month: 'short'
    });
    const year = date.getFullYear();
    const monthInvoices = invoices.filter(inv => {
      const invDate = new Date(inv.date);
      return invDate.getMonth() === date.getMonth() && invDate.getFullYear() === year;
    });
    return {
      name: month,
      revenus: monthInvoices.filter(i => i.paymentStatus === 'paid').reduce((sum, i) => sum + i.total, 0),
      impayés: monthInvoices.filter(i => i.paymentStatus === 'unpaid').reduce((sum, i) => sum + i.total, 0)
    };
  });
  if (loading) {
    return <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>;
  }
  return <div className="space-y-6 md:space-y-8 animate-fade-in">
      {/* Offline Status Banner */}
      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
        <div className="flex items-center gap-3">
          {isOnline ? (
            <Badge variant="outline" className="gap-1.5 bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
              <Wifi className="w-3 h-3" />
              En ligne
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5 bg-amber-500/10 text-amber-600 border-amber-500/30">
              <WifiOff className="w-3 h-3" />
              Hors ligne
            </Badge>
          )}
          <span className="text-sm text-muted-foreground">
            {isOnline ? 'Synchronisé avec le cloud' : 'Mode hors ligne - données locales'}
          </span>
        </div>
        {isOnline && (
          <Button
            variant="ghost"
            size="sm"
            onClick={syncData}
            disabled={isSyncing}
            className="gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Sync...' : 'Sync'}
          </Button>
        )}
      </div>

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Tableau de bord</h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Bienvenue sur <span className="facelect-gradient-text font-semibold">FACELECT</span> - Facture Électronique
          </p>
        </div>
        <Link to="/create" className="btn-facelect inline-flex items-center gap-2 px-4 py-2 rounded-lg">
          <FileText className="w-4 h-4" /> Nouvelle facture
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        {[{
        title: 'Total Facturé',
        value: `${stats.totalInvoiced.toLocaleString()} USD`,
        icon: DollarSign
      }, {
        title: 'Impayées',
        value: `${stats.unpaidInvoices.toLocaleString()} USD`,
        icon: AlertCircle
      }, {
        title: 'Revenus Mensuels',
        value: `${stats.monthlyRevenue.toLocaleString()} USD`,
        icon: TrendingUp
      }, {
        title: 'Documents',
        value: stats.totalDocuments.toString(),
        icon: FileText
      }].map(stat => <div key={stat.title} className="stat-card px-0">
            <div className="p-2 md:p-3 rounded-xl bg-primary/10 text-primary w-fit mb-2 md:mb-4">
              <stat.icon className="w-4 h-4 md:w-6 md:h-6" />
            </div>
            <p className="text-xs md:text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
            <p className="text-lg md:text-2xl font-bold text-foreground">{stat.value}</p>
          </div>)}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Revenue Chart */}
        <div className="bg-card rounded-xl border shadow-sm p-4 md:p-6 px-[2px]">
          <h2 className="text-lg font-semibold mb-4">Revenus mensuels</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={monthlyData}>
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Legend />
              <Bar dataKey="revenus" fill="#10B981" name="Revenus" radius={[4, 4, 0, 0]} />
              <Bar dataKey="impayés" fill="#F59E0B" name="Impayés" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Document Type Distribution */}
        <div className="bg-card rounded-xl border shadow-sm p-4 md:p-6">
          <h2 className="text-lg font-semibold mb-4">Répartition par type</h2>
          {typeData.length > 0 ? <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={typeData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value" label>
                  {typeData.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer> : <div className="h-[250px] flex items-center justify-center text-muted-foreground">
              Aucun document créé
            </div>}
        </div>
      </div>

      {/* Recent Invoices */}
      <div className="bg-card rounded-xl border shadow-sm p-4 md:p-6">
        <div className="flex items-center justify-between mb-4 md:mb-6">
          <h2 className="text-lg md:text-xl font-semibold text-foreground">Documents récents</h2>
          <Link to="/history" className="text-primary hover:underline text-sm font-medium">Voir tout →</Link>
        </div>

        {recentInvoices.length > 0 ? <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 md:px-4 text-muted-foreground font-medium">N°</th>
                  <th className="text-left py-3 px-2 md:px-4 text-muted-foreground font-medium">Client</th>
                  <th className="text-left py-3 px-2 md:px-4 text-muted-foreground font-medium hidden sm:table-cell">Montant</th>
                  <th className="text-left py-3 px-2 md:px-4 text-muted-foreground font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map(inv => <tr key={inv.id} className="border-b border-border hover:bg-muted/50">
                    <td className="py-3 px-2 md:px-4 font-mono text-xs md:text-sm">{inv.invoiceNumber}</td>
                    <td className="py-3 px-2 md:px-4 font-medium truncate max-w-[120px]">{inv.clientName}</td>
                    <td className="py-3 px-2 md:px-4 font-semibold hidden sm:table-cell">{inv.total.toLocaleString()} {inv.currency}</td>
                    <td className="py-3 px-2 md:px-4">
                      <span className={`status-badge ${inv.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`}>
                        {inv.paymentStatus === 'paid' ? 'Payé' : 'À payer'}
                      </span>
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div> : <div className="text-center py-12">
            <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">Aucun document créé</p>
            <Link to="/create" className="btn-facelect inline-block mt-4 px-4 py-2 rounded-lg">Créer votre première facture</Link>
          </div>}
      </div>
    </div>;
}