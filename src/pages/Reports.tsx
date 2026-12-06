import { useState, useMemo } from 'react';
import { isRealInvoice, needsPayment, collectedAmount, monthlySubscriptionFinancials } from '@/lib/moneyTotals';
import { amountDue } from '@/lib/invoiceAdvance';
import { BarChart3, TrendingUp, TrendingDown, DollarSign, Calendar, Download, FileText, AlertCircle, CheckCircle2, Package, FileDown } from 'lucide-react';
import jsPDF from 'jspdf';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useDebts } from '@/hooks/useDebts';
import { useProducts } from '@/hooks/useProducts';
import { useSubscriptions } from '@/hooks/useSubscriptions';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { ExtendedCurrency, CURRENCY_CONFIG } from '@/types/invoice';
import { useExpenses } from '@/hooks/useExpenses';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TransfersReport from '@/components/reports/TransfersReport';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { useIsMobile } from '@/hooks/use-mobile';

type Period = 'day' | 'week' | 'month' | 'quarter' | 'year';

const PERIOD_LABELS: Record<Period, string> = {
  day: 'Aujourd\'hui',
  week: 'Cette semaine',
  month: 'Ce mois',
  quarter: 'Ce trimestre',
  year: 'Cette année',
};

const COLORS = ['#10B981', '#0EA5E9', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6'];

function getStartDate(period: Period): Date {
  const now = new Date();
  switch (period) {
    case 'day':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case 'week': {
      const d = new Date(now);
      d.setDate(d.getDate() - d.getDay() + 1);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    case 'month':
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case 'quarter': {
      const q = Math.floor(now.getMonth() / 3) * 3;
      return new Date(now.getFullYear(), q, 1);
    }
    case 'year':
      return new Date(now.getFullYear(), 0, 1);
  }
}

export default function Reports() {
  const isMobile = useIsMobile();
  const [period, setPeriod] = useState<Period>('month');
  const { invoices } = useOfflineInvoices();
  const { debts } = useDebts();
  const { products } = useProducts();
  const { subscriptions } = useSubscriptions();
  const { expenses } = useExpenses();
  const { primaryCurrency, convertToPrimary, formatPrimary, rates, lastUpdated } = useGlobalCurrency();
  const { convert, formatCurrency, manualMode } = useCurrencyConverter();
  const [displayCurrency, setDisplayCurrency] = useState<ExtendedCurrency>(primaryCurrency);
  const formatDisplay = (amountInPrimary: number) =>
    formatCurrency(convert(amountInPrimary, primaryCurrency, displayCurrency), displayCurrency);

  const startDate = useMemo(() => getStartDate(period), [period]);

  const periodInvoices = useMemo(() =>
    invoices.filter(inv => new Date(inv.date) >= startDate),
    [invoices, startDate]
  );

  const periodDebts = useMemo(() =>
    debts.filter(d => new Date(d.createdAt) >= startDate),
    [debts, startDate]
  );

  // Revenue stats
  // All financial values converted to user's primary currency
  const totalRevenue = periodInvoices
    .reduce((sum, i) => sum + convertToPrimary(collectedAmount(i), i.currency), 0);

  const totalUnpaid = periodInvoices
    .filter(needsPayment)
    .reduce((sum, i) => sum + convertToPrimary(amountDue(i), i.currency), 0);

  const totalInvoiced = periodInvoices.filter(isRealInvoice).reduce((sum, i) => sum + convertToPrimary(i.total, i.currency), 0);

  // Expenses + profit
  const periodExpenses = useMemo(
    () => expenses.filter(e => new Date(e.expenseDate) >= startDate),
    [expenses, startDate]
  );
  const totalExpenses = periodExpenses.reduce((sum, e) => sum + convertToPrimary(e.amount, e.currency), 0);
  const netProfit = totalRevenue - totalExpenses;

  // Debts stats — converted
  const totalDebtAmount = periodDebts.reduce((sum, d) => sum + convertToPrimary(d.totalAmount, d.currency), 0);
  const totalDebtPaid = periodDebts.reduce((sum, d) => sum + convertToPrimary(d.paidAmount, d.currency), 0);
  const totalDebtRemaining = periodDebts.reduce((sum, d) => sum + convertToPrimary(d.remainingAmount, d.currency), 0);

  // Products/Stock stats — products store currency per row
  const totalStockValue = products.reduce(
    (sum, p) => sum + convertToPrimary(p.price * p.quantityInStock, (p as any).currency || 'USD'),
    0
  );
  const lowStockProducts = products.filter(p => p.quantityInStock <= p.minStockAlert);

  // Subscription stats
  const activeSubscriptions = subscriptions.filter(s => s.isActive);
  const subscriptionFinancials = monthlySubscriptionFinancials(activeSubscriptions, convertToPrimary);
  const subscriptionRevenue = subscriptionFinancials.revenue;

  // Document type breakdown
  const docTypeData = useMemo(() => {
    const types: Record<string, number> = {};
    periodInvoices.forEach(inv => {
      const label = inv.documentType === 'facture' ? 'Factures' :
        inv.documentType === 'proforma' ? 'Proforma' :
        inv.documentType === 'recu' ? 'Reçus' :
        inv.documentType === 'devis' ? 'Devis' : inv.documentType;
      types[label] = (types[label] || 0) + 1;
    });
    return Object.entries(types).map(([name, value]) => ({ name, value }));
  }, [periodInvoices]);

  // Payment status breakdown
  const paymentData = [
    { name: 'Payé', value: periodInvoices.filter(i => isRealInvoice(i) && i.paymentStatus === 'paid').length, color: '#10B981' },
    { name: 'Partiel', value: periodInvoices.filter(i => isRealInvoice(i) && i.paymentStatus === 'partial').length, color: '#3B82F6' },
    { name: 'Impayé', value: periodInvoices.filter(i => isRealInvoice(i) && i.paymentStatus === 'unpaid').length, color: '#F59E0B' },
  ].filter(d => d.value > 0);

  // Debt status breakdown
  const debtStatusData = [
    { name: 'Payées', value: periodDebts.filter(d => d.status === 'paid').length, color: '#10B981' },
    { name: 'En attente', value: periodDebts.filter(d => d.status === 'pending').length, color: '#F59E0B' },
    { name: 'En retard', value: periodDebts.filter(d => d.status === 'overdue').length, color: '#EF4444' },
  ].filter(d => d.value > 0);

  const handleExport = () => {
    const report = {
      periode: PERIOD_LABELS[period],
      dateGeneration: new Date().toISOString(),
      resume: {
        totalFacture: totalInvoiced,
        totalPaye: totalRevenue,
        totalImpaye: totalUnpaid,
        nombreDocuments: periodInvoices.length,
      },
      dettes: {
        total: totalDebtAmount,
        paye: totalDebtPaid,
        restant: totalDebtRemaining,
        nombre: periodDebts.length,
      },
      stock: {
        valeurTotale: totalStockValue,
        produitsBas: lowStockProducts.length,
        totalProduits: products.length,
      },
      abonnements: {
        actifs: activeSubscriptions.length,
        revenuRecurrentMensuel: subscriptionRevenue,
        achatsFournisseursMensuels: subscriptionFinancials.providerCost,
        beneficeNetMensuel: subscriptionFinancials.profit,
        devise: primaryCurrency,
      },
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapport-${period}-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const fmt = (n: number) => `${convert(n, primaryCurrency, displayCurrency).toFixed(2)} ${displayCurrency}`;
    let y = 15;
    pdf.setFontSize(18); pdf.text('Rapport d\'activité', 105, y, { align: 'center' }); y += 7;
    pdf.setFontSize(11); pdf.text(`Période : ${PERIOD_LABELS[period]}`, 105, y, { align: 'center' }); y += 5;
    pdf.setFontSize(9); pdf.text(`Généré le ${new Date().toLocaleString('fr-FR')} — Devise : ${displayCurrency}`, 105, y, { align: 'center' }); y += 8;

    const section = (title: string, rows: [string, string][]) => {
      pdf.setFontSize(13); pdf.setFont(undefined, 'bold'); pdf.text(title, 15, y); y += 6;
      pdf.setFontSize(10); pdf.setFont(undefined, 'normal');
      rows.forEach(([k, v]) => {
        if (y > 280) { pdf.addPage(); y = 15; }
        pdf.text(k, 18, y); pdf.text(v, 195, y, { align: 'right' }); y += 5;
      });
      y += 4;
    };

    section('Ventes', [
      ['Documents créés', String(periodInvoices.length)],
      ['Total facturé', fmt(totalInvoiced)],
      ['Payé (entrées)', fmt(totalRevenue)],
      ['Impayé', fmt(totalUnpaid)],
    ]);
    section('Dépenses & Bénéfices', [
      ['Total dépenses', fmt(totalExpenses)],
      ['Bénéfice net', fmt(netProfit)],
    ]);
    section('Dettes', [
      ['Total dettes', fmt(totalDebtAmount)],
      ['Payé', fmt(totalDebtPaid)],
      ['Restant', fmt(totalDebtRemaining)],
      ['Nombre', String(periodDebts.length)],
    ]);
    section('Stock', [
      ['Total produits', String(products.length)],
      ['Valeur du stock', fmt(totalStockValue)],
      ['Produits en stock bas', String(lowStockProducts.length)],
    ]);
    section('Abonnements (équivalent mensuel)', [
      ['Actifs', String(activeSubscriptions.length)],
      ['Revenu récurrent mensuel', fmt(subscriptionRevenue)],
      ['Achats fournisseurs mensuels', fmt(subscriptionFinancials.providerCost)],
      ['Bénéfice net mensuel', fmt(subscriptionFinancials.profit)],
    ]);

    pdf.save(`rapport-${period}-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="min-w-0 space-y-4 animate-fade-in sm:space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Rapports</h1>
          <p className="text-muted-foreground mt-1 text-sm">Inventaire et rapport périodique de votre activité</p>
        </div>
        <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
          <Select value={displayCurrency} onValueChange={(v) => setDisplayCurrency(v as ExtendedCurrency)}>
            <SelectTrigger className="w-full min-w-0 sm:w-[140px]" aria-label="Devise d’affichage"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(CURRENCY_CONFIG) as ExtendedCurrency[]).map(c => (
                <SelectItem key={c} value={c}>Affichage : {c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <SelectTrigger className="w-full min-w-0 sm:w-[180px]" aria-label="Période du rapport">
              <Calendar className="mr-2 h-4 w-4 shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PERIOD_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handleExport} className="w-full gap-2 sm:w-auto">
            <Download className="h-4 w-4 shrink-0" /> JSON
          </Button>
          <Button onClick={handleExportPDF} className="w-full gap-2 sm:w-auto">
            <FileDown className="h-4 w-4 shrink-0" /> PDF
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="border-0 shadow-md bg-gradient-to-br from-primary/10 to-primary/5">
          <CardContent className="min-w-0 p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span className="text-xs text-muted-foreground">Entrées (payé)</span>
            </div>
            <p className="break-words text-lg font-bold leading-tight text-foreground [overflow-wrap:anywhere] min-[390px]:text-xl sm:text-2xl">{formatDisplay(totalRevenue)}</p>
            <p className="text-xs text-muted-foreground">Affichage : {displayCurrency}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md bg-gradient-to-br from-amber-500/10 to-amber-500/5">
          <CardContent className="min-w-0 p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span className="text-xs text-muted-foreground">Impayés</span>
            </div>
            <p className="break-words text-lg font-bold leading-tight text-foreground [overflow-wrap:anywhere] min-[390px]:text-xl sm:text-2xl">{formatDisplay(totalUnpaid)}</p>
            <p className="text-xs text-muted-foreground">Affichage : {displayCurrency}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md bg-gradient-to-br from-destructive/10 to-destructive/5">
          <CardContent className="min-w-0 p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingDown className="w-4 h-4 text-destructive" />
              <span className="text-xs text-muted-foreground">Dettes restantes</span>
            </div>
            <p className="break-words text-lg font-bold leading-tight text-foreground [overflow-wrap:anywhere] min-[390px]:text-xl sm:text-2xl">{formatDisplay(totalDebtRemaining)}</p>
            <p className="text-xs text-muted-foreground">Affichage : {displayCurrency}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md bg-gradient-to-br from-secondary/10 to-secondary/5">
          <CardContent className="min-w-0 p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <Package className="w-4 h-4 text-secondary" />
              <span className="text-xs text-muted-foreground">Valeur du stock</span>
            </div>
            <p className="break-words text-lg font-bold leading-tight text-foreground [overflow-wrap:anywhere] min-[390px]:text-xl sm:text-2xl">{formatDisplay(totalStockValue)}</p>
            <p className="text-xs text-muted-foreground">Affichage : {displayCurrency}</p>
          </CardContent>
        </Card>
      </div>

      {/* Profit + Rates panel */}
      <Card className="min-w-0 border-0 shadow-md bg-gradient-to-r from-primary/5 to-secondary/5">
        <CardContent className="grid min-w-0 grid-cols-1 items-center gap-4 p-4 md:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Dépenses ({PERIOD_LABELS[period]})</p>
            <p className="break-words text-xl font-bold text-destructive [overflow-wrap:anywhere]">{formatDisplay(totalExpenses)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Bénéfice net (Revenus − Dépenses)</p>
            <p className={`break-words text-xl font-bold [overflow-wrap:anywhere] sm:text-2xl ${netProfit >= 0 ? 'text-green-600' : 'text-destructive'}`}>
              {formatDisplay(netProfit)}
            </p>
          </div>
          <div className="min-w-0 space-y-1 break-words border-t pt-3 text-xs text-muted-foreground md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <p className="font-semibold text-foreground">Taux de change (base USD)</p>
            <p>1 USD = {rates.EUR?.toFixed(2)} EUR · {rates.CDF?.toFixed(0)} CDF</p>
            <p>1 USD = {rates.GBP?.toFixed(2)} GBP · {rates.XAF?.toFixed(0)} XAF</p>
            {lastUpdated ? (
              <p>MAJ : {new Date(lastUpdated).toLocaleString('fr-FR')}</p>
            ) : (
              <p className="text-amber-600">Mode hors-ligne (taux de secours)</p>
            )}
            {manualMode && <p className="text-green-600 font-semibold">Taux manuels actifs (figés)</p>}
            <p className="italic">Devise principale : {primaryCurrency}</p>
          </div>
        </CardContent>
      </Card>

      {/* Tabs for different reports */}
      <Tabs defaultValue="sales" className="min-w-0 space-y-4">
        <div className="-mx-1 overflow-x-auto px-1 pb-1 md:mx-0 md:overflow-visible md:px-0" aria-label="Catégories de rapports">
          <TabsList className="flex h-auto w-max min-w-full justify-start gap-1 p-1 md:grid md:w-full md:max-w-2xl md:grid-cols-5">
            <TabsTrigger value="sales" className="min-h-10 flex-none px-4 md:min-w-0 md:px-3">Ventes</TabsTrigger>
            <TabsTrigger value="debts" className="min-h-10 flex-none px-4 md:min-w-0 md:px-3">Dettes</TabsTrigger>
            <TabsTrigger value="stock" className="min-h-10 flex-none px-4 md:min-w-0 md:px-3">Stock</TabsTrigger>
            <TabsTrigger value="subscriptions" className="min-h-10 flex-none px-4 md:min-w-0 md:px-3">Abonnements</TabsTrigger>
            <TabsTrigger value="transfers" className="min-h-10 flex-none px-4 md:min-w-0 md:px-3">Transferts</TabsTrigger>
          </TabsList>
        </div>

        {/* Sales Tab */}
        <TabsContent value="sales">
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  Documents par type
                </CardTitle>
              </CardHeader>
              <CardContent>
                {docTypeData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={docTypeData} cx="50%" cy="45%" innerRadius={isMobile ? 38 : 50} outerRadius={isMobile ? 68 : 90} paddingAngle={4} dataKey="value">
                        {docTypeData.map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} />))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-center text-muted-foreground py-12">Aucun document pour cette période</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-primary" />
                  Statut des paiements
                </CardTitle>
              </CardHeader>
              <CardContent>
                {paymentData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={paymentData} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                      <Tooltip />
                      <Bar dataKey="value" name="Documents" radius={[8, 8, 0, 0]}>
                        {paymentData.map((entry, i) => (<Cell key={i} fill={entry.color} />))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-center text-muted-foreground py-12">Aucun paiement pour cette période</p>
                )}
              </CardContent>
            </Card>

            {/* Summary */}
            <Card className="border-0 shadow-lg lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg">Résumé des ventes — {PERIOD_LABELS[period]}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 md:grid-cols-4">
                  <div className="p-4 rounded-xl bg-muted/30">
                    <p className="text-sm text-muted-foreground">Documents créés</p>
                    <p className="break-words text-xl font-bold [overflow-wrap:anywhere] sm:text-2xl">{periodInvoices.length}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/30">
                    <p className="text-sm text-muted-foreground">Total facturé</p>
                    <p className="break-words text-xl font-bold [overflow-wrap:anywhere] sm:text-2xl">{formatDisplay(totalInvoiced)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-primary/10">
                    <p className="text-sm text-muted-foreground">Payé</p>
                    <p className="break-words text-xl font-bold text-primary [overflow-wrap:anywhere] sm:text-2xl">{formatDisplay(totalRevenue)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-amber-500/10">
                    <p className="text-sm text-muted-foreground">Impayé</p>
                    <p className="break-words text-xl font-bold text-amber-600 [overflow-wrap:anywhere] sm:text-2xl">{formatDisplay(totalUnpaid)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Debts Tab */}
        <TabsContent value="debts">
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Statut des dettes</CardTitle>
              </CardHeader>
              <CardContent>
                {debtStatusData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={debtStatusData} cx="50%" cy="45%" innerRadius={isMobile ? 38 : 50} outerRadius={isMobile ? 68 : 90} paddingAngle={4} dataKey="value">
                        {debtStatusData.map((entry, i) => (<Cell key={i} fill={entry.color} />))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-center text-muted-foreground py-12">Aucune dette pour cette période</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Résumé des dettes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-muted/30 p-3 sm:p-4">
                    <span className="text-muted-foreground">Total dettes</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere]">{formatDisplay(totalDebtAmount)}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-primary/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Montant payé</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right text-primary [overflow-wrap:anywhere]">{formatDisplay(totalDebtPaid)}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-destructive/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Restant à payer</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right text-destructive [overflow-wrap:anywhere]">{formatDisplay(totalDebtRemaining)}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-muted/30 p-3 sm:p-4">
                    <span className="text-muted-foreground">Nombre de dettes</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere]">{periodDebts.length}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Stock Tab */}
        <TabsContent value="stock">
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Package className="w-5 h-5" />
                  Inventaire
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-muted/30 p-3 sm:p-4">
                    <span className="text-muted-foreground">Total produits</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere]">{products.length}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-secondary/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Valeur totale du stock</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere]">{formatDisplay(totalStockValue)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-destructive/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Produits en stock bas</span>
                    <Badge variant={lowStockProducts.length > 0 ? 'destructive' : 'secondary'}>
                      {lowStockProducts.length}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {lowStockProducts.length > 0 && (
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2 text-destructive">
                    <AlertCircle className="w-5 h-5" />
                    Alertes de stock
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {lowStockProducts.map(p => (
                      <div key={p.id} className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 border border-destructive/20 bg-destructive/5 p-3">
                        <div>
                          <p className="font-medium text-sm">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{p.category || 'Sans catégorie'}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-destructive">{p.quantityInStock} {p.unit}</p>
                          <p className="text-xs text-muted-foreground">Min: {p.minStockAlert}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Subscriptions Tab */}
        <TabsContent value="subscriptions">
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Résumé des abonnements</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-primary/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Abonnements actifs</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere]">{activeSubscriptions.length}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-secondary/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Revenu récurrent mensuel</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere]">{formatDisplay(subscriptionRevenue)}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-orange-500/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Achats fournisseurs / mois</span>
                    <span className="min-w-0 break-words text-left font-bold [overflow-wrap:anywhere] min-[430px]:text-right">{formatDisplay(subscriptionFinancials.providerCost)}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-emerald-500/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Bénéfice net / mois</span>
                    <span className={`min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere] ${subscriptionFinancials.profit < 0 ? 'text-destructive' : ''}`}>{formatDisplay(subscriptionFinancials.profit)}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-amber-500/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">Échéances à venir (7j)</span>
                    <span className="min-w-0 break-words text-left font-bold min-[430px]:text-right [overflow-wrap:anywhere]">
                      {subscriptions.filter(s => {
                        const days = Math.ceil((new Date(s.nextDueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                        return s.isActive && days >= 0 && days <= 7;
                      }).length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl min-[430px]:flex-row min-[430px]:items-start min-[430px]:justify-between min-[430px]:gap-3 bg-destructive/10 p-3 sm:p-4">
                    <span className="text-muted-foreground">En retard</span>
                    <Badge variant="destructive">
                      {subscriptions.filter(s => {
                        const days = Math.ceil((new Date(s.nextDueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                        return s.isActive && days < 0;
                      }).length}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Bilan entrées/sorties</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-5 rounded-xl bg-primary/10">
                    <p className="text-sm text-muted-foreground mb-1">Total des entrées</p>
                    <p className="break-words text-2xl font-bold text-primary [overflow-wrap:anywhere] sm:text-3xl">
                      {formatDisplay(totalRevenue + totalDebtPaid)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Ventes payées + Dettes récupérées</p>
                  </div>
                  <div className="p-5 rounded-xl bg-destructive/10">
                    <p className="text-sm text-muted-foreground mb-1">Total des sorties / impayés</p>
                    <p className="break-words text-2xl font-bold text-destructive [overflow-wrap:anywhere] sm:text-3xl">
                      {formatDisplay(totalUnpaid + totalDebtRemaining)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Factures impayées + Dettes restantes</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="transfers">
          <TransfersReport from={startDate} />
        </TabsContent>
      </Tabs>
    </div>
  );
}