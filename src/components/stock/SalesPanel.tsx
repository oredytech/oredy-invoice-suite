import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ShoppingBag } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import type { Invoice } from '@/types/invoice';
import { productSales } from '@/lib/productSales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
export function SalesPanel({ invoices, currency, value }: { invoices: Invoice[]; currency: string; value: (n: number, c: string) => number }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const sales = useMemo(() => productSales(invoices, value).filter(s => (!from || s.date >= from) && (!to || s.date <= to) && `${s.name} ${s.client} ${s.number}`.toLowerCase().includes(search.toLowerCase())), [invoices, value, from, to, search]);
  const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const totals = sales.reduce((t, s) => ({ revenue: t.revenue + s.normalizedRevenue, collected: t.collected + s.normalizedCollected, quantity: t.quantity + s.quantity, margin: t.margin + (s.normalizedCost == null ? 0 : s.normalizedRevenue - s.normalizedCost) }), { revenue: 0, collected: 0, quantity: 0, margin: 0 });
  const months = Object.values(sales.reduce<Record<string, { month: string; ventes: number; encaisse: number }>>((all, s) => {
    const month = s.date.slice(0, 7);
    all[month] ||= { month, ventes: 0, encaisse: 0 };
    all[month].ventes += s.normalizedRevenue; all[month].encaisse += s.normalizedCollected;
    return all;
  }, {})).sort((a, b) => a.month.localeCompare(b.month));
  const exportCsv = () => {
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Facture', 'Client', 'Produit', 'Quantité', 'Devise', 'Vente', 'Encaissé', 'Prix d’achat total'], ...sales.map(s => [s.date, s.number, s.client, s.name, s.quantity, s.currency, s.revenue, s.collected, s.cost ?? 'Non renseigné'])];
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.map(escape).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'ventes-produits.csv'; a.click(); URL.revokeObjectURL(url);
  };
  return <div className="space-y-6">
    <p className="text-xs text-muted-foreground">Ventes issues des factures avec produits liés au stock. Les anciennes lignes sans produit lié ne sont pas incluses.</p>
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex-1 min-w-48"><Input aria-label="Rechercher une vente" placeholder="Produit, client, facture…" value={search} onChange={e => setSearch(e.target.value)} /></div>
      <div><label htmlFor="sales-from" className="text-xs text-muted-foreground">Du</label><Input id="sales-from" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
      <div><label htmlFor="sales-to" className="text-xs text-muted-foreground">Au</label><Input id="sales-to" type="date" value={to} onChange={e => setTo(e.target.value)} min={from} /></div>
      <Button variant="outline" disabled={!sales.length} onClick={exportCsv}><Download className="w-4 h-4 mr-2" />Rapport CSV</Button>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y py-5">
      {[['Produits vendus', fmt(totals.quantity)], ['Ventes facturées', `${fmt(totals.revenue)} ${currency}`], ['Encaissé', `${fmt(totals.collected)} ${currency}`], ['Reste à encaisser', `${fmt(totals.revenue - totals.collected)} ${currency}`]].map(([label, amount]) => <div key={label} className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="text-lg font-bold break-words mt-1">{amount}</p></div>)}
    </div>
    {sales.length ? <>
      <div><h3 className="font-semibold mb-3">Ventes par mois · {currency}</h3><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={months}><CartesianGrid stroke="hsl(var(--border))" vertical={false} /><XAxis dataKey="month" /><YAxis width={65} /><Tooltip formatter={(n: number) => `${fmt(n)} ${currency}`} /><Bar dataKey="ventes" name="Facturé" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /><Bar dataKey="encaisse" name="Encaissé" fill="hsl(var(--secondary))" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
      <p className="text-sm">Marge brute connue : <strong>{fmt(totals.margin)} {currency}</strong>{sales.some(s => s.cost == null) && <span className="text-muted-foreground"> · Prix d’achat non renseigné pour certains produits ; leur marge est exclue.</span>}</p>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="border-b text-left text-muted-foreground"><tr>{['Date / facture', 'Produit / client', 'Quantité', 'Vente', 'Encaissé', 'État'].map(h => <th key={h} className="p-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead><tbody>{sales.map((s, i) => <tr key={`${s.invoiceId}-${i}`} className="border-b"><td className="p-3 whitespace-nowrap">{s.date}<br /><Link to={`/edit/${s.invoiceId}`} className="text-primary underline">{s.number}</Link></td><td className="p-3 min-w-40">{s.name}<p className="text-muted-foreground text-xs">{s.client}</p></td><td className="p-3">{s.quantity}</td><td className="p-3 whitespace-nowrap">{fmt(s.revenue)} {s.currency}</td><td className="p-3 whitespace-nowrap">{fmt(s.collected)} {s.currency}</td><td className="p-3"><Badge variant="outline">{s.status === 'paid' ? 'Payé' : s.status === 'partial' ? 'Partiel' : 'Impayé'}</Badge></td></tr>)}</tbody></table></div>
    </> : <div className="py-12 text-center"><ShoppingBag className="h-10 w-10 mx-auto text-muted-foreground mb-3" /><p className="text-muted-foreground">Aucune vente facturée de produit sur cette période.</p></div>}
  </div>;
}
