import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, FilePlus, History, DollarSign, FileText, AlertCircle, TrendingUp, Plus, Trash2, Download, MessageCircle, Mail, Send, Phone, Search, Eye, Filter } from "lucide-react";
import { useState, useRef } from "react";
import { toast } from "sonner";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import NotFound from "@/pages/NotFound";
import { useInvoices } from "@/hooks/useInvoices";
import { Invoice, InvoiceItem, DocumentType, PaymentStatus, Currency } from "@/types/invoice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import oredyLogo from "@/assets/oredy-logo.png";
import ceoSignature from "@/assets/ceo-signature.png";

const queryClient = new QueryClient();

const navItems = [
  { path: "/", label: "Tableau de bord", icon: LayoutDashboard },
  { path: "/create", label: "Créer un document", icon: FilePlus },
  { path: "/history", label: "Historique", icon: History },
];

function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  return (
    <div className="min-h-screen flex bg-background">
      <aside className="w-64 bg-sidebar text-sidebar-foreground flex flex-col shadow-xl">
        <div className="p-6 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <img src={oredyLogo} alt="Oredy" className="w-10 h-10 object-contain bg-white rounded-lg p-1" />
            <div>
              <h1 className="font-bold text-lg text-white">OREDY</h1>
              <p className="text-xs text-sidebar-foreground/70">Technologies</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link key={item.path} to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${isActive ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-lg" : "text-sidebar-foreground/80 hover:bg-sidebar-accent"}`}>
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-sidebar-border text-center text-xs text-sidebar-foreground/60">
          <p>www.oredytech.com</p>
          <p>+243 851 006 476</p>
        </div>
      </aside>
      <main className="flex-1 overflow-auto p-8">{children}</main>
    </div>
  );
}

function Dashboard() {
  const { invoices, getStats } = useInvoices();
  const stats = getStats();
  const recentInvoices = [...invoices].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Tableau de bord</h1>
          <p className="text-muted-foreground mt-1">Bienvenue sur le système de facturation Oredy Technologies</p>
        </div>
        <Link to="/create" className="btn-oredy inline-flex items-center gap-2 px-4 py-2 rounded-lg">
          <FileText className="w-4 h-4" /> Nouvelle facture
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { title: "Total Facturé", value: `${stats.totalInvoiced.toLocaleString()} USD`, icon: DollarSign },
          { title: "Factures Impayées", value: `${stats.unpaidInvoices.toLocaleString()} USD`, icon: AlertCircle },
          { title: "Revenus Mensuels", value: `${stats.monthlyRevenue.toLocaleString()} USD`, icon: TrendingUp },
          { title: "Total Documents", value: stats.totalDocuments.toString(), icon: FileText },
        ].map((stat) => (
          <div key={stat.title} className="stat-card">
            <div className="p-3 rounded-xl bg-primary/10 text-primary w-fit mb-4"><stat.icon className="w-6 h-6" /></div>
            <p className="text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
            <p className="text-2xl font-bold text-foreground">{stat.value}</p>
          </div>
        ))}
      </div>
      <div className="bg-card rounded-xl border shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-foreground">Documents récents</h2>
          <Link to="/history" className="text-primary hover:underline text-sm font-medium">Voir tout →</Link>
        </div>
        {recentInvoices.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">N°</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Client</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Montant</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Statut</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-border hover:bg-muted/50">
                    <td className="py-4 px-4 font-mono text-sm">{inv.invoiceNumber}</td>
                    <td className="py-4 px-4 font-medium">{inv.clientName}</td>
                    <td className="py-4 px-4 font-semibold">{inv.total} {inv.currency}</td>
                    <td className="py-4 px-4">
                      <span className={`status-badge ${inv.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`}>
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
            <Link to="/create" className="btn-oredy inline-block mt-4 px-4 py-2 rounded-lg">Créer votre première facture</Link>
          </div>
        )}
      </div>
    </div>
  );
}

const documentTypeLabels = { facture: 'FACTURE', proforma: 'FACTURE PROFORMA', recu: 'REÇU' };
const defaultNote = "Si le paiement n'est pas effectué dans un mois suivant la date d'échéance, des pénalités pourront être appliquées ou le site web pourra être supprimé.";

function InvoicePreview({ invoice }: { invoice: Partial<Invoice> }) {
  const items = invoice.items || [];
  const total = items.reduce((sum, item) => sum + (item.priceHT || 0), 0);
  const formattedDate = invoice.date ? new Date(invoice.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase() : new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();

  return (
    <div className="bg-white w-full max-w-[210mm] mx-auto shadow-2xl" style={{ fontFamily: 'Inter, sans-serif', minHeight: '297mm' }}>
      <div className="invoice-gradient-header relative overflow-hidden">
        <div className="absolute -left-20 -top-20 w-40 h-40 bg-white/5 rounded-full" />
        <div className="relative px-8 py-6">
          <div className="flex items-center gap-4">
            <div className="bg-white p-2 rounded-lg"><img src={oredyLogo} alt="Oredy" className="w-16 h-16 object-contain" /></div>
            <div>
              <h1 className="text-3xl font-bold text-white tracking-wide">OREDY TECHNOLOGIES</h1>
              <p className="text-primary/80 text-sm mt-1">www.oredytech.com</p>
            </div>
          </div>
        </div>
        <svg className="absolute bottom-0 left-0 w-full" height="20" viewBox="0 0 1440 20" preserveAspectRatio="none">
          <path d="M0,20 C480,0 960,20 1440,10 L1440,20 L0,20 Z" fill="white" />
        </svg>
      </div>

      <div className="px-8 pt-8 pb-4 relative">
        <div className="absolute left-0 top-0 w-48 h-64 overflow-hidden pointer-events-none opacity-30">
          <svg viewBox="0 0 200 300" className="w-full h-full">
            <ellipse cx="-20" cy="150" rx="120" ry="200" fill="none" stroke="hsl(199 89% 48%)" strokeWidth="2" />
          </svg>
        </div>
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-5xl font-black text-primary tracking-tight">{documentTypeLabels[invoice.documentType || 'facture']}</h2>
            <p className="text-lg text-muted-foreground mt-1">No. {invoice.invoiceNumber || '000027'}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Date:</p>
            <p className="font-semibold">{formattedDate}</p>
          </div>
        </div>
      </div>

      <div className="px-8 py-6 grid grid-cols-2 gap-8">
        <div>
          <p className="text-sm text-muted-foreground mb-2">Client facturé:</p>
          <p className="font-bold text-lg text-foreground">{invoice.clientName || '-'}</p>
          {invoice.clientWebsite && <p className="text-muted-foreground">{invoice.clientWebsite}</p>}
          <p className="text-muted-foreground">No TVA : {invoice.clientTVA || '-'}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground mb-2">Détails du paiement :</p>
          <p className="font-medium">Payée : {invoice.paymentStatus === 'paid' ? 'Payé' : 'À Payer'}</p>
          <p className="font-medium">A payer : {total} {invoice.currency || 'USD'}</p>
        </div>
      </div>

      <div className="px-8 py-4">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-oredy-accent text-white">
              <th className="py-3 px-4 text-left font-semibold rounded-tl-lg">Désignation</th>
              <th className="py-3 px-4 text-right font-semibold rounded-tr-lg w-32">Prix ht</th>
            </tr>
          </thead>
          <tbody>
            {items.length > 0 ? items.map((item, idx) => (
              <tr key={item.id || idx} className="border-b border-border">
                <td className="py-4 px-4 text-foreground">{item.designation}</td>
                <td className="py-4 px-4 text-right font-medium">{item.priceHT}</td>
              </tr>
            )) : (
              <tr className="border-b border-border"><td className="py-4 px-4 text-muted-foreground italic" colSpan={2}>Aucune désignation</td></tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-oredy-accent text-white">
              <td className="py-3 px-4 text-right font-semibold rounded-bl-lg">Total</td>
              <td className="py-3 px-4 text-right font-bold rounded-br-lg">{total} {invoice.currency || 'USD'}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="px-8 py-6">
        <p className="font-semibold mb-2">Méthode de payement: <span className="font-normal">{invoice.paymentMethod || '-'}</span></p>
        {invoice.note && <div className="mt-4"><p className="font-semibold">Note:</p><p className="text-muted-foreground text-sm mt-1">{invoice.note}</p></div>}
      </div>

      <div className="px-8 py-8 relative">
        <div className="absolute right-0 bottom-0 w-48 h-48 overflow-hidden pointer-events-none opacity-30">
          <svg viewBox="0 0 200 200" className="w-full h-full">
            <ellipse cx="220" cy="100" rx="120" ry="150" fill="none" stroke="hsl(199 89% 48%)" strokeWidth="2" />
          </svg>
        </div>
        <div className="flex justify-end"><img src={ceoSignature} alt="Signature CEO" className="h-24 object-contain" /></div>
      </div>

      <div className="bg-oredy-accent/10 px-8 py-4 text-center mt-auto">
        <p className="font-semibold text-primary">www.oredytech.com</p>
        <p className="text-muted-foreground">+2243851006476</p>
        <p className="text-primary">contact@oredytech.com</p>
      </div>
    </div>
  );
}

function CreatePage() {
  const navigate = useNavigate();
  const { addInvoice, getNextInvoiceNumber } = useInvoices();
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [documentType, setDocumentType] = useState<DocumentType>('facture');
  const [clientName, setClientName] = useState('');
  const [clientWebsite, setClientWebsite] = useState('');
  const [clientTVA, setClientTVA] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [note, setNote] = useState(defaultNote);
  const [items, setItems] = useState<InvoiceItem[]>([{ id: crypto.randomUUID(), designation: '', priceHT: 0 }]);
  const [showPreview, setShowPreview] = useState(false);

  const invoiceNumber = getNextInvoiceNumber();
  const total = items.reduce((sum, item) => sum + (item.priceHT || 0), 0);
  const invoiceData: Partial<Invoice> = { documentType, clientName, clientWebsite, clientTVA, paymentStatus, currency, date, paymentMethod, note, items, total, invoiceNumber };

  const addItem = () => setItems([...items, { id: crypto.randomUUID(), designation: '', priceHT: 0 }]);
  const removeItem = (id: string) => items.length > 1 && setItems(items.filter(i => i.id !== id));
  const updateItem = (id: string, field: 'designation' | 'priceHT', value: string | number) => {
    setItems(items.map(i => i.id === id ? { ...i, [field]: field === 'priceHT' ? Number(value) : value } : i));
  };

  const handleSave = () => {
    if (!clientName) { toast.error('Entrez le nom du client'); return; }
    if (!items.some(i => i.designation)) { toast.error('Ajoutez au moins une désignation'); return; }
    addInvoice({ documentType, clientName, clientWebsite, clientTVA, paymentStatus, currency, date, paymentMethod, note, items, total });
    toast.success('Document enregistré!');
    navigate('/history');
  };

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    toast.loading('Génération du PDF...');
    try {
      const canvas = await html2canvas(invoiceRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const pdf = new jsPDF('p', 'mm', 'a4');
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, (canvas.height * 210) / canvas.width);
      pdf.save(`${documentType}_${invoiceNumber}_${clientName || 'client'}.pdf`);
      toast.dismiss(); toast.success('PDF téléchargé!');
    } catch (e) { toast.dismiss(); toast.error('Erreur lors de la génération'); }
  };

  const shareMessage = `Bonjour ${clientName},\n\nFacture N° ${invoiceNumber} - ${total} ${currency}\n\nOredy Technologies`;
  const shareWhatsApp = () => window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank');
  const shareEmail = () => window.open(`mailto:?subject=Facture N° ${invoiceNumber}&body=${encodeURIComponent(shareMessage)}`, '_blank');
  const shareTelegram = () => window.open(`https://t.me/share/url?text=${encodeURIComponent(shareMessage)}`, '_blank');
  const shareSMS = () => window.open(`sms:?body=${encodeURIComponent(shareMessage)}`, '_blank');

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Créer un document</h1>
          <p className="text-muted-foreground mt-1">Remplissez les informations pour générer votre document</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setShowPreview(!showPreview)}><Eye className="w-4 h-4 mr-2" />{showPreview ? 'Masquer' : 'Aperçu'}</Button>
          <Button onClick={handleSave} className="btn-oredy">Enregistrer</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="bg-card rounded-xl border shadow-sm p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Type de document</Label>
              <Select value={documentType} onValueChange={(v) => setDocumentType(v as DocumentType)}>
                <SelectTrigger className="input-oredy"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="facture">Facture</SelectItem>
                  <SelectItem value="proforma">Facture Proforma</SelectItem>
                  <SelectItem value="recu">Reçu</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>N° Document</Label>
              <Input value={invoiceNumber} readOnly className="input-oredy bg-muted" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Nom du client *</Label><Input value={clientName} onChange={e => setClientName(e.target.value)} className="input-oredy" placeholder="Nom ou entreprise" /></div>
            <div className="space-y-2"><Label>Site web</Label><Input value={clientWebsite} onChange={e => setClientWebsite(e.target.value)} className="input-oredy" placeholder="www.exemple.com" /></div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>N° TVA</Label><Input value={clientTVA} onChange={e => setClientTVA(e.target.value)} className="input-oredy" placeholder="Optionnel" /></div>
            <div className="space-y-2">
              <Label>Statut</Label>
              <Select value={paymentStatus} onValueChange={(v) => setPaymentStatus(v as PaymentStatus)}>
                <SelectTrigger className="input-oredy"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="unpaid">À Payer</SelectItem><SelectItem value="paid">Payé</SelectItem></SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Date</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} className="input-oredy" /></div>
            <div className="space-y-2">
              <Label>Devise</Label>
              <Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
                <SelectTrigger className="input-oredy"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="USD">USD ($)</SelectItem><SelectItem value="CDF">CDF (Fc)</SelectItem></SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-lg">Désignations</Label>
              <Button onClick={addItem} size="sm" className="btn-oredy gap-2"><Plus className="w-4 h-4" />Ajouter</Button>
            </div>
            {items.map((item, idx) => (
              <div key={item.id} className="flex gap-3 items-start">
                <Input value={item.designation} onChange={e => updateItem(item.id, 'designation', e.target.value)} placeholder={`Désignation ${idx + 1}`} className="input-oredy flex-1" />
                <Input type="number" value={item.priceHT || ''} onChange={e => updateItem(item.id, 'priceHT', e.target.value)} placeholder="Prix" className="input-oredy w-28" />
                <Button variant="ghost" size="icon" onClick={() => removeItem(item.id)} disabled={items.length === 1} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
              </div>
            ))}
            <div className="flex justify-end pt-4 border-t">
              <div className="text-right"><p className="text-sm text-muted-foreground">Total</p><p className="text-2xl font-bold text-primary">{total} {currency}</p></div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Méthode de paiement</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger className="input-oredy"><SelectValue placeholder="Sélectionner" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Virement bancaire">Virement bancaire</SelectItem>
                <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                <SelectItem value="Espèces">Espèces</SelectItem>
                <SelectItem value="PayPal">PayPal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2"><Label>Note</Label><Textarea value={note} onChange={e => setNote(e.target.value)} className="input-oredy min-h-[80px]" /></div>
        </div>

        <div className="space-y-6">
          <div className="bg-card rounded-xl border shadow-sm p-6 space-y-4">
            <h3 className="font-semibold text-lg">Actions</h3>
            <Button onClick={handleDownloadPDF} className="w-full btn-oredy gap-2 py-6"><Download className="w-5 h-5" />Télécharger en PDF</Button>
            <div className="pt-4 border-t">
              <p className="text-sm text-muted-foreground mb-3">Partager via</p>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" onClick={shareWhatsApp} className="gap-2 py-5 border-green-500/30 text-green-600 hover:bg-green-50"><MessageCircle className="w-4 h-4" />WhatsApp</Button>
                <Button variant="outline" onClick={shareEmail} className="gap-2 py-5 border-blue-500/30 text-blue-600 hover:bg-blue-50"><Mail className="w-4 h-4" />Email</Button>
                <Button variant="outline" onClick={shareTelegram} className="gap-2 py-5 border-sky-500/30 text-sky-600 hover:bg-sky-50"><Send className="w-4 h-4" />Telegram</Button>
                <Button variant="outline" onClick={shareSMS} className="gap-2 py-5 border-purple-500/30 text-purple-600 hover:bg-purple-50"><Phone className="w-4 h-4" />SMS</Button>
              </div>
            </div>
          </div>

          {showPreview && (
            <div className="bg-muted/50 rounded-xl p-4 overflow-auto max-h-[700px]">
              <p className="text-sm text-muted-foreground mb-4 text-center">Aperçu</p>
              <div className="transform scale-[0.55] origin-top"><InvoicePreview invoice={invoiceData} /></div>
            </div>
          )}
        </div>
      </div>

      <div className="fixed left-[-9999px] top-0"><div ref={invoiceRef}><InvoicePreview invoice={invoiceData} /></div></div>
    </div>
  );
}

function HistoryPage() {
  const { invoices, deleteInvoice } = useInvoices();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const filtered = invoices.filter(inv => {
    const matchesSearch = inv.clientName.toLowerCase().includes(search.toLowerCase()) || inv.invoiceNumber.includes(search);
    const matchesType = typeFilter === 'all' || inv.documentType === typeFilter;
    return matchesSearch && matchesType;
  }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleDelete = (id: string, num: string) => {
    if (confirm(`Supprimer le document N° ${num} ?`)) { deleteInvoice(id); toast.success('Document supprimé'); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-3xl font-bold text-foreground">Historique</h1><p className="text-muted-foreground mt-1">Consultez et gérez tous vos documents</p></div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher..." className="pl-10 input-oredy" />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full md:w-48 input-oredy"><Filter className="w-4 h-4 mr-2" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            <SelectItem value="facture">Factures</SelectItem>
            <SelectItem value="proforma">Proforma</SelectItem>
            <SelectItem value="recu">Reçus</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left py-4 px-6 text-sm font-semibold">N°</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold">Client</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold">Type</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold">Montant</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold">Statut</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold">Date</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id} className="border-t border-border hover:bg-muted/30">
                    <td className="py-4 px-6 font-mono">{inv.invoiceNumber}</td>
                    <td className="py-4 px-6 font-medium">{inv.clientName}</td>
                    <td className="py-4 px-6"><span className="capitalize bg-primary/10 text-primary px-3 py-1 rounded-full text-sm">{inv.documentType}</span></td>
                    <td className="py-4 px-6 font-semibold">{inv.total.toLocaleString()} {inv.currency}</td>
                    <td className="py-4 px-6"><span className={`status-badge ${inv.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`}>{inv.paymentStatus === 'paid' ? 'Payé' : 'À payer'}</span></td>
                    <td className="py-4 px-6 text-muted-foreground">{new Date(inv.createdAt).toLocaleDateString('fr-FR')}</td>
                    <td className="py-4 px-6">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => setSelectedInvoice(inv)} className="text-primary"><Eye className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(inv.id, inv.invoiceNumber)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-16">
            <Search className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">{search || typeFilter !== 'all' ? 'Aucun résultat' : 'Aucun document'}</p>
          </div>
        )}
      </div>

      <Dialog open={!!selectedInvoice} onOpenChange={() => setSelectedInvoice(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader><DialogTitle>Aperçu - {selectedInvoice?.documentType?.toUpperCase()} N° {selectedInvoice?.invoiceNumber}</DialogTitle></DialogHeader>
          {selectedInvoice && <div className="transform scale-[0.65] origin-top"><InvoicePreview invoice={selectedInvoice} /></div>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppLayout>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/create" element={<CreatePage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
