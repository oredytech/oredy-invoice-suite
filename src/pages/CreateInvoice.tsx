import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Download,
  MessageCircle,
  Mail,
  Send,
  Phone,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineTemplates, DEFAULT_TEMPLATE } from '@/hooks/useOfflineTemplates';
import { Invoice, InvoiceItem, DocumentType, PaymentStatus, Currency } from '@/types/invoice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import InvoicePreview from '@/components/invoice/InvoicePreview';

const defaultNote =
  "Si le paiement n'est pas effectué dans un mois suivant la date d'échéance, des pénalités pourront être appliquées ou le site web pourra être supprimé.";

export default function CreateInvoice() {
  const navigate = useNavigate();
  const { addInvoice, invoices } = useOfflineInvoices();
  const { templates, getDefaultTemplate, getNextInvoiceNumber, incrementInvoiceNumber } =
    useOfflineTemplates();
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
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: crypto.randomUUID(), designation: '', description: '', priceHT: 0, quantity: 1, sortOrder: 0 },
  ]);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('default');
  const [saving, setSaving] = useState(false);

  // Get the selected template
  const selectedTemplate =
    selectedTemplateId === 'default'
      ? null
      : templates.find((t) => t.id === selectedTemplateId) || null;

  // Generate invoice number based on template or simple counting
  const getInvoiceNumber = () => {
    if (selectedTemplate) {
      return getNextInvoiceNumber(selectedTemplate);
    }
    // If no template, generate based on existing invoices count
    const existingNumbers = invoices
      .map((inv) => parseInt(inv.invoiceNumber.replace(/\D/g, ''), 10))
      .filter((n) => !isNaN(n));
    const maxNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
    return String(maxNum + 1).padStart(6, '0');
  };

  const invoiceNumber = getInvoiceNumber();

  const total = items.reduce((sum, item) => sum + (item.priceHT || 0) * (item.quantity || 1), 0);

  const invoiceData: Partial<Invoice> = {
    documentType,
    clientName,
    clientWebsite,
    clientTVA,
    paymentStatus,
    currency,
    date,
    paymentMethod,
    note,
    items,
    total,
    invoiceNumber,
  };

  const addItem = () =>
    setItems([
      ...items,
      {
        id: crypto.randomUUID(),
        designation: '',
        description: '',
        priceHT: 0,
        quantity: 1,
        sortOrder: items.length,
      },
    ]);

  const removeItem = (id: string) =>
    items.length > 1 && setItems(items.filter((i) => i.id !== id));

  const updateItem = (
    id: string,
    field: 'designation' | 'description' | 'priceHT' | 'quantity',
    value: string | number
  ) => {
    setItems(
      items.map((i) =>
        i.id === id
          ? {
              ...i,
              [field]: field === 'priceHT' || field === 'quantity' 
                ? (value === '' ? 0 : Number(value)) 
                : value,
            }
          : i
      )
    );
  };

  const handleSave = async () => {
    if (!clientName) {
      toast.error('Entrez le nom du client');
      return;
    }
    if (!items.some((i) => i.designation)) {
      toast.error('Ajoutez au moins une désignation');
      return;
    }

    setSaving(true);

    const result = await addInvoice({
      documentType,
      clientName,
      clientWebsite,
      clientTVA,
      paymentStatus,
      currency,
      date,
      paymentMethod,
      note,
      items,
      total,
      invoiceNumber,
      templateId: selectedTemplate?.id,
    });

    if (result) {
      // Increment the template's invoice number if using a template
      if (selectedTemplate) {
        await incrementInvoiceNumber(selectedTemplate.id);
      }
      toast.success('Document enregistré!');
      navigate('/history');
    }

    setSaving(false);
  };

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    toast.loading('Génération du PDF...');
    try {
      const canvas = await html2canvas(invoiceRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const pdf = new jsPDF('p', 'mm', 'a4');
      pdf.addImage(
        canvas.toDataURL('image/png'),
        'PNG',
        0,
        0,
        210,
        (canvas.height * 210) / canvas.width
      );
      pdf.save(`${documentType}_${invoiceNumber}_${clientName || 'client'}.pdf`);
      toast.dismiss();
      toast.success('PDF téléchargé!');
    } catch (e) {
      toast.dismiss();
      toast.error('Erreur lors de la génération');
    }
  };

  const shareMessage = `Bonjour ${clientName},\n\nDocument N° ${invoiceNumber}\nMontant: ${total.toLocaleString()} ${currency}\n\nConsultez et téléchargez votre document sur FACELECT.\n\nCordialement,\nFACELECT - Facture Électronique`;
  const shareWhatsApp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank');
  const shareEmail = () =>
    window.open(
      `mailto:?subject=Document N° ${invoiceNumber} - FACELECT&body=${encodeURIComponent(shareMessage)}`,
      '_blank'
    );
  const shareTelegram = () =>
    window.open(`https://t.me/share/url?text=${encodeURIComponent(shareMessage)}`, '_blank');
  const shareSMS = () =>
    window.open(`sms:?body=${encodeURIComponent(shareMessage)}`, '_blank');

  // Filter templates by document type
  const availableTemplates = templates.filter((t) => t.documentType === documentType);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Créer un document</h1>
          <p className="text-muted-foreground mt-1">
            Remplissez les informations pour générer votre document
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setShowPreview(!showPreview)}>
            <Eye className="w-4 h-4 mr-2" />
            {showPreview ? 'Masquer' : 'Aperçu'}
          </Button>
          <Button onClick={handleSave} className="btn-oredy" disabled={saving}>
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Form */}
        <div className="bg-card rounded-xl border shadow-sm p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Type de document</Label>
              <Select
                value={documentType}
                onValueChange={(v) => {
                  setDocumentType(v as DocumentType);
                  setSelectedTemplateId('default');
                }}
              >
                <SelectTrigger className="input-oredy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="facture">Facture</SelectItem>
                  <SelectItem value="proforma">Facture Proforma</SelectItem>
                  <SelectItem value="recu">Reçu</SelectItem>
                  <SelectItem value="devis">Devis</SelectItem>
                  <SelectItem value="bon_commande">Bon de Commande</SelectItem>
                  <SelectItem value="bon_livraison">Bon de Livraison</SelectItem>
                  <SelectItem value="avoir">Avoir (Note de crédit)</SelectItem>
                  <SelectItem value="bon_retour">Bon de Retour</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Modèle</Label>
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger className="input-oredy">
                  <SelectValue placeholder="Par défaut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Par défaut (Oredy)</SelectItem>
                  {availableTemplates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>N° Document</Label>
              <Input value={invoiceNumber} readOnly className="input-oredy bg-muted" />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-oredy"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nom du client *</Label>
              <Input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="input-oredy"
                placeholder="Nom ou entreprise"
              />
            </div>
            <div className="space-y-2">
              <Label>Site web</Label>
              <Input
                value={clientWebsite}
                onChange={(e) => setClientWebsite(e.target.value)}
                className="input-oredy"
                placeholder="www.exemple.com"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>N° TVA</Label>
              <Input
                value={clientTVA}
                onChange={(e) => setClientTVA(e.target.value)}
                className="input-oredy"
                placeholder="Optionnel"
              />
            </div>
            <div className="space-y-2">
              <Label>Devise</Label>
              <Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
                <SelectTrigger className="input-oredy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="CDF">CDF (Fc)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Statut</Label>
              <Select
                value={paymentStatus}
                onValueChange={(v) => setPaymentStatus(v as PaymentStatus)}
              >
                <SelectTrigger className="input-oredy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unpaid">À Payer</SelectItem>
                  <SelectItem value="paid">Payé</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Méthode de paiement</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="input-oredy">
                  <SelectValue placeholder="Sélectionner" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Virement bancaire">Virement bancaire</SelectItem>
                  <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                  <SelectItem value="Espèces">Espèces</SelectItem>
                  <SelectItem value="PayPal">PayPal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Items */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-lg">Désignations</Label>
              <Button onClick={addItem} size="sm" className="btn-oredy gap-2">
                <Plus className="w-4 h-4" />
                Ajouter
              </Button>
            </div>
            {items.map((item, idx) => (
              <div key={item.id} className="space-y-3 p-4 border rounded-lg bg-muted/30">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 space-y-2">
                    <Input
                      value={item.designation}
                      onChange={(e) => updateItem(item.id, 'designation', e.target.value)}
                      placeholder={`Désignation ${idx + 1}`}
                      className="input-facelect"
                    />
                    <Textarea
                      value={item.description || ''}
                      onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                      placeholder="Description détaillée (optionnel)"
                      className="input-facelect min-h-[60px] text-sm"
                    />
                  </div>
                  <div className="flex flex-row sm:flex-col gap-2 items-center sm:items-end">
                    <div className="flex-1 sm:flex-none w-full sm:w-auto">
                      <Label className="text-xs text-muted-foreground sm:hidden mb-1 block">Qté</Label>
                      <Input
                        type="number"
                        value={item.quantity === 0 ? '' : item.quantity}
                        onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                        placeholder="Qté"
                        className="input-facelect w-full sm:w-20 text-center"
                        min={1}
                      />
                    </div>
                    <div className="flex-1 sm:flex-none w-full sm:w-auto">
                      <Label className="text-xs text-muted-foreground sm:hidden mb-1 block">Prix</Label>
                      <Input
                        type="number"
                        value={item.priceHT === 0 ? '' : item.priceHT}
                        onChange={(e) => updateItem(item.id, 'priceHT', e.target.value)}
                        placeholder="Prix"
                        className="input-facelect w-full sm:w-28"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(item.id)}
                      disabled={items.length === 1}
                      className="text-destructive shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div className="text-right text-sm text-muted-foreground pt-2 border-t border-border/50">
                  Sous-total: {((item.priceHT || 0) * (item.quantity || 1)).toLocaleString()}{' '}
                  {currency}
                </div>
              </div>
            ))}
            <div className="flex justify-end pt-4 border-t">
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold text-primary">
                  {total.toLocaleString()} {currency}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input-oredy min-h-[80px]"
            />
          </div>
        </div>

        {/* Actions & Preview */}
        <div className="space-y-6">
          <div className="bg-card rounded-xl border shadow-sm p-6 space-y-4">
            <h3 className="font-semibold text-lg">Actions</h3>
            <Button onClick={handleDownloadPDF} className="w-full btn-oredy gap-2 py-6">
              <Download className="w-5 h-5" />
              Télécharger en PDF
            </Button>
            <div className="pt-4 border-t">
              <p className="text-sm text-muted-foreground mb-3">Partager via</p>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={shareWhatsApp}
                  className="gap-2 py-5 border-green-500/30 text-green-600 hover:bg-green-50"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </Button>
                <Button
                  variant="outline"
                  onClick={shareEmail}
                  className="gap-2 py-5 border-blue-500/30 text-blue-600 hover:bg-blue-50"
                >
                  <Mail className="w-4 h-4" />
                  Email
                </Button>
                <Button
                  variant="outline"
                  onClick={shareTelegram}
                  className="gap-2 py-5 border-sky-500/30 text-sky-600 hover:bg-sky-50"
                >
                  <Send className="w-4 h-4" />
                  Telegram
                </Button>
                <Button
                  variant="outline"
                  onClick={shareSMS}
                  className="gap-2 py-5 border-purple-500/30 text-purple-600 hover:bg-purple-50"
                >
                  <Phone className="w-4 h-4" />
                  SMS
                </Button>
              </div>
            </div>
          </div>

          {showPreview && (
            <div className="bg-muted/50 rounded-xl p-4 overflow-auto max-h-[700px]">
              <p className="text-sm text-muted-foreground mb-4 text-center">Aperçu</p>
              <div className="transform scale-[0.55] origin-top">
                <InvoicePreview invoice={invoiceData} template={selectedTemplate} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hidden PDF render */}
      <div className="fixed left-[-9999px] top-0">
        <div ref={invoiceRef}>
          <InvoicePreview invoice={invoiceData} template={selectedTemplate} />
        </div>
      </div>
    </div>
  );
}
