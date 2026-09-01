import { Link } from 'react-router-dom';
import { DollarSign, AlertCircle, TrendingUp, TrendingDown, FileText, Wifi, WifiOff, RefreshCw, CalendarClock, BellRing, Globe, Users, ArrowUpRight, Receipt } from 'lucide-react';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useClients } from '@/hooks/useClients';
import { useExpenses } from '@/hooks/useExpenses';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import RecurringInvoiceManager from '@/components/recurring/RecurringInvoiceManager';
import PaymentReminderPanel from '@/components/reminders/PaymentReminderPanel';
import CurrencyConverter from '@/components/currency/CurrencyConverter';
import LanguageSelector from '@/components/language/LanguageSelector';
import MonthlyGoalCard from '@/components/dashboard/MonthlyGoalCard';
import ActivityLogCard from '@/components/dashboard/ActivityLogCard';

const CHART_COLORS = ['#10B981', '#0EA5E9', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#6366F1'];

export default function Dashboard() {
  const { isOnline, isSyncing, syncData } = useOfflineAuth();
  const { invoices, loading, getStats } = useOfflineInvoices();
  const { clients } = useClients();
  const { expenses } = useExpenses();
  const { convert } = useCurrencyConverter();
  const { primaryCurrency } = useGlobalCurrency();
  const stats = getStats();
  const totalExpenses = expenses.reduce(
    (s, e) => s + convert(e.amount, e.currency as any, primaryCurrency as any),
    0
  );
  const netProfit = stats.totalInvoiced - totalExpenses;
  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  // Document type distribution
  const typeData = [
    { name: 'Factures', value: invoices.filter(i => i.documentType === 'facture').length },
    { name: 'Proforma', value: invoices.filter(i => i.documentType === 'proforma').length },
    { name: 'Reçus', value: invoices.filter(i => i.documentType === 'recu').length },
    { name: 'Devis', value: invoices.filter(i => i.documentType === 'devis').length },
    { name: 'Bons de Commande', value: invoices.filter(i => i.documentType === 'bon_commande').length },
    { name: 'Bons de Livraison', value: invoices.filter(i => i.documentType === 'bon_livraison').length },
    { name: 'Avoirs', value: invoices.filter(i => i.documentType === 'avoir').length },
    { name: 'Bons de Retour', value: invoices.filter(i => i.documentType === 'bon_retour').length },
  ].filter(d => d.value > 0);

  // Monthly revenue (last 6 months)
  const monthlyData = Array.from({ length: 6 }, (_, i) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - i));
    const month = date.toLocaleDateString('fr-FR', { month: 'short' });
    const year = date.getFullYear();
    const monthInvoices = invoices.filter(inv => {
      const invDate = new Date(inv.date);
      return invDate.getMonth() === date.getMonth() && invDate.getFullYear() === year;
    });
    const monthExpenses = expenses.filter((e: any) => {
      const d = new Date(e.expenseDate || e.createdAt);
      return d.getMonth() === date.getMonth() && d.getFullYear() === year;
    });
    const revenus = monthInvoices
      .filter(i => i.paymentStatus === 'paid')
      .reduce((sum, i) => sum + convert(i.total, i.currency as any, primaryCurrency as any), 0);
    const impayes = monthInvoices
      .filter(i => i.paymentStatus === 'unpaid')
      .reduce((sum, i) => sum + convert(i.total, i.currency as any, primaryCurrency as any), 0);
    const depenses = monthExpenses.reduce(
      (s, e: any) => s + convert(e.amount, e.currency as any, primaryCurrency as any),
      0
    );
    return {
      name: month,
      revenus: Math.round(revenus),
      impayés: Math.round(impayes),
      dépenses: Math.round(depenses),
      bénéfice: Math.round(revenus - depenses),
    };
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5 md:space-y-8 animate-fade-in">
      {/* Status bar */}
      <Card className="overflow-hidden border-0 shadow-lg bg-gradient-to-r from-primary/5 via-secondary/5 to-accent/5">
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <LanguageSelector compact />
              {isOnline ? (
                <Badge className="gap-1.5 bg-gradient-to-r from-primary to-secondary text-white border-0 shadow-md">
                  <Wifi className="w-3 h-3" /> En ligne
                </Badge>
              ) : (
                <Badge variant="secondary" className="gap-1.5 shadow-sm">
                  <WifiOff className="w-3 h-3" /> Hors ligne
                </Badge>
              )}
              <span className="text-xs sm:text-sm text-muted-foreground hidden md:inline">
                {isOnline ? 'Synchronisé avec le cloud' : 'Mode hors ligne - données locales'}
              </span>
            </div>
            {isOnline && (
              <Button variant="outline" size="sm" onClick={syncData} disabled={isSyncing} className="w-full sm:w-auto gap-1.5 hover:bg-primary/10 hover:text-primary hover:border-primary transition-all duration-300">
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Sync...' : 'Synchroniser'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Page heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Tableau de bord</h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base truncate">
            Bienvenue sur <span className="facelect-gradient-text font-semibold">FACELECT</span> - Facture Électronique
          </p>
        </div>
        <Link to="/create" className="group inline-flex w-full sm:w-auto items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-secondary text-white font-medium shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5">
          <FileText className="w-4 h-4" /> Nouvelle facture
          <ArrowUpRight className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />
        </Link>
      </div>
      {/* Stats cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
        {[
          { title: 'Total Facturé', value: `${stats.totalInvoiced.toLocaleString()}`, suffix: primaryCurrency, icon: DollarSign, gradient: 'from-primary/20 to-primary/5', iconBg: 'bg-primary/20', iconColor: 'text-primary' },
          { title: 'Impayées', value: `${stats.unpaidInvoices.toLocaleString()}`, suffix: primaryCurrency, icon: AlertCircle, gradient: 'from-amber-500/20 to-amber-500/5', iconBg: 'bg-amber-500/20', iconColor: 'text-amber-600' },
          { title: 'Revenus Mensuels', value: `${stats.monthlyRevenue.toLocaleString()}`, suffix: primaryCurrency, icon: TrendingUp, gradient: 'from-secondary/20 to-secondary/5', iconBg: 'bg-secondary/20', iconColor: 'text-secondary' },
          { title: 'Dépenses', value: `${Math.round(totalExpenses).toLocaleString()}`, suffix: primaryCurrency, icon: TrendingDown, gradient: 'from-rose-500/20 to-rose-500/5', iconBg: 'bg-rose-500/20', iconColor: 'text-rose-600' },
          { title: 'Bénéfice net', value: `${Math.round(netProfit).toLocaleString()}`, suffix: primaryCurrency, icon: Receipt, gradient: netProfit >= 0 ? 'from-emerald-500/20 to-emerald-500/5' : 'from-destructive/20 to-destructive/5', iconBg: netProfit >= 0 ? 'bg-emerald-500/20' : 'bg-destructive/20', iconColor: netProfit >= 0 ? 'text-emerald-600' : 'text-destructive' },
          { title: 'Documents', value: stats.totalDocuments.toString(), icon: FileText, gradient: 'from-purple-500/20 to-purple-500/5', iconBg: 'bg-purple-500/20', iconColor: 'text-purple-600' },
          { title: 'Clients', value: clients.length.toString(), icon: Users, gradient: 'from-pink-500/20 to-pink-500/5', iconBg: 'bg-pink-500/20', iconColor: 'text-pink-600' },
        ].map(stat => (
          <Card key={stat.title} className={`group min-w-0 overflow-hidden border-0 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 bg-gradient-to-br ${stat.gradient}`}>
            <CardContent className="p-3 sm:p-4">
              <div className={`p-2 sm:p-2.5 rounded-xl ${stat.iconBg} w-fit mb-2 sm:mb-3 group-hover:scale-110 transition-transform duration-300`}>
                <stat.icon className={`w-4 h-4 sm:w-5 sm:h-5 ${stat.iconColor}`} />
              </div>
              <p className="text-[10px] sm:text-xs font-medium text-muted-foreground mb-1 truncate">{stat.title}</p>
              <div className="flex flex-wrap items-baseline gap-x-1">
                <span className="min-w-0 text-sm sm:text-lg md:text-2xl font-bold text-foreground break-all leading-tight">{stat.value}</span>
                {stat.suffix && <span className="text-[9px] sm:text-xs md:text-sm text-muted-foreground shrink-0">{stat.suffix}</span>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        {/* Monthly Revenue Chart */}
        <Card className="min-w-0 overflow-hidden border-0 shadow-lg hover:shadow-xl transition-shadow duration-300">
          <CardHeader className="bg-gradient-to-r from-primary/5 to-secondary/5 pb-4">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <TrendingUp className="w-5 h-5 text-primary" />
              Revenus mensuels
            </CardTitle>
            <CardDescription>Aperçu des 6 derniers mois</CardDescription>
          </CardHeader>
          <CardContent className="pt-4 sm:pt-6 px-2 sm:px-6">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={monthlyData} barGap={4} margin={{ left: 0, right: 8 }}>
                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v / 1000}k`} width={38} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', background: 'white' }} formatter={(value: number) => [`${value.toLocaleString()} ${primaryCurrency}`, '']} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="revenus" fill="hsl(160, 84%, 39%)" name="Revenus" radius={[6, 6, 0, 0]} />
                <Bar dataKey="impayés" fill="hsl(38, 92%, 50%)" name="Impayés" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Document Type Distribution */}
        <Card className="min-w-0 overflow-hidden border-0 shadow-lg hover:shadow-xl transition-shadow duration-300">
          <CardHeader className="bg-gradient-to-r from-secondary/5 to-accent/5 pb-4">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <FileText className="w-5 h-5 text-secondary" />
              Répartition par type
            </CardTitle>
            <CardDescription>Distribution des documents créés</CardDescription>
          </CardHeader>
          <CardContent className="pt-4 sm:pt-6 px-2 sm:px-6">
            {typeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {typeData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      borderRadius: '12px', 
                      border: 'none', 
                      boxShadow: '0 10px 40px rgba(0,0,0,0.1)' 
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex flex-col items-center justify-center text-muted-foreground">
                <FileText className="w-12 h-12 mb-3 opacity-30" />
                <p>Aucun document créé</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly goal + Activity log */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        <MonthlyGoalCard
          currentRevenue={Math.round(stats.monthlyRevenue)}
          currentProfit={Math.round(netProfit)}
          currency={primaryCurrency}
        />
        <ActivityLogCard />
      </div>

      {/* Expenses & Net Profit per month */}
      <Card className="min-w-0 overflow-hidden border-0 shadow-lg hover:shadow-xl transition-shadow duration-300">
        <CardHeader className="bg-gradient-to-r from-rose-500/5 to-emerald-500/5 pb-4">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Receipt className="w-5 h-5 text-rose-600" />
            Dépenses & Bénéfice net mensuels
          </CardTitle>
          <CardDescription>6 derniers mois — en {primaryCurrency} (factures + dépenses hors facture)</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 sm:pt-6 px-2 sm:px-6">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthlyData} barGap={4} margin={{ left: 0, right: 8 }}>
              <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis fontSize={11} tickLine={false} axisLine={false} width={42} tickFormatter={(v) => Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', background: 'white' }} formatter={(value: number, name: string) => [`${value.toLocaleString()} ${primaryCurrency}`, name]} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="dépenses" fill="hsl(0, 72%, 51%)" name="Dépenses" radius={[6, 6, 0, 0]} />
              <Bar dataKey="bénéfice" fill="hsl(160, 84%, 39%)" name="Bénéfice net" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Tabbed Section with enhanced styling */}
      <Tabs defaultValue="recent">
      <Card className="overflow-hidden border-0 shadow-lg">
        <CardHeader className="bg-gradient-to-r from-muted/50 to-muted/30 border-b pb-4">
            <TabsList className="grid w-full grid-cols-4 bg-background/80 backdrop-blur-sm p-1 rounded-xl">
              <TabsTrigger value="recent" className="gap-1.5 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white data-[state=active]:shadow-md transition-all duration-300">
                <FileText className="w-4 h-4" /> 
                <span className="hidden sm:inline">Récents</span>
              </TabsTrigger>
              <TabsTrigger value="recurring" className="gap-1.5 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white data-[state=active]:shadow-md transition-all duration-300">
                <CalendarClock className="w-4 h-4" /> 
                <span className="hidden sm:inline">Récurrentes</span>
              </TabsTrigger>
              <TabsTrigger value="reminders" className="gap-1.5 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white data-[state=active]:shadow-md transition-all duration-300">
                <BellRing className="w-4 h-4" /> 
                <span className="hidden sm:inline">Rappels</span>
              </TabsTrigger>
              <TabsTrigger value="currency" className="gap-1.5 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white data-[state=active]:shadow-md transition-all duration-300">
                <Globe className="w-4 h-4" /> 
                <span className="hidden sm:inline">Devises</span>
              </TabsTrigger>
            </TabsList>
        </CardHeader>
          <TabsContent value="recent" className="m-0">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Documents récents</h3>
                <Link to="/history" className="text-primary hover:text-primary/80 text-sm font-medium inline-flex items-center gap-1 group transition-colors">
                  Voir tout 
                  <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </Link>
              </div>
              {recentInvoices.length > 0 ? (
                <div className="space-y-3">
                  {recentInvoices.map(inv => (
                    <div 
                      key={inv.id} 
                      className="flex items-center justify-between p-4 rounded-xl bg-gradient-to-r from-muted/30 to-muted/10 hover:from-muted/50 hover:to-muted/20 transition-all duration-300 group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold shadow-md">
                          {inv.clientName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{inv.clientName}</p>
                          <p className="text-sm text-muted-foreground font-mono">{inv.invoiceNumber}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right hidden sm:block">
                          <p className="font-semibold">{inv.total.toLocaleString()} {inv.currency}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(inv.date).toLocaleDateString('fr-FR')}
                          </p>
                        </div>
                        <Badge 
                          className={`${
                            inv.paymentStatus === 'paid' 
                              ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white border-0' 
                              : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0'
                          } shadow-sm`}
                        >
                          {inv.paymentStatus === 'paid' ? 'Payé' : 'À payer'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center mx-auto mb-4">
                    <FileText className="w-8 h-8 text-muted-foreground/50" />
                  </div>
                  <p className="text-muted-foreground mb-4">Aucun document créé</p>
                  <Link 
                    to="/create" 
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-primary to-secondary text-white font-medium shadow-md hover:shadow-lg transition-all duration-300"
                  >
                    <FileText className="w-4 h-4" />
                    Créer votre première facture
                  </Link>
                </div>
              )}
            </CardContent>
          </TabsContent>

          <TabsContent value="recurring" className="m-0">
            <CardContent className="p-6">
              <RecurringInvoiceManager />
            </CardContent>
          </TabsContent>

          <TabsContent value="reminders" className="m-0">
            <CardContent className="p-6">
              <PaymentReminderPanel />
            </CardContent>
          </TabsContent>

          <TabsContent value="currency" className="m-0">
            <CardContent className="p-6">
              <div className="grid gap-6 md:grid-cols-2">
                <CurrencyConverter />
                <Card className="bg-gradient-to-br from-muted/30 to-muted/10 border-0 shadow-inner">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Globe className="w-4 h-4 text-primary" />
                      Devises Supportées
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {[
                      { flag: '🇺🇸', name: 'Dollar américain', code: 'USD' },
                      { flag: '🇪🇺', name: 'Euro', code: 'EUR' },
                      { flag: '🇬🇧', name: 'Livre sterling', code: 'GBP' },
                      { flag: '🇨🇩', name: 'Franc congolais', code: 'CDF' },
                      { flag: '🌍', name: 'Franc CFA (CEMAC)', code: 'XAF' },
                      { flag: '🌍', name: 'Franc CFA (UEMOA)', code: 'XOF' },
                    ].map(currency => (
                      <div 
                        key={currency.code}
                        className="flex items-center justify-between p-3 rounded-xl bg-background/80 hover:bg-background transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-lg">{currency.flag}</span>
                          <span className="text-sm">{currency.name}</span>
                        </span>
                        <Badge variant="outline" className="font-mono">{currency.code}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </TabsContent>
      </Card>
      </Tabs>
    </div>
  );
}
