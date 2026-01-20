import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
import { DocumentType, PaymentStatus, Currency, InvoiceItem, Invoice } from '@/types/invoice';

interface InvoiceFormProps {
  onUpdate: (data: Partial<Invoice>) => void;
  invoiceNumber: string;
}

const defaultNote = "Si le paiement n'est pas effectué dans un mois suivant la date d'échéance, des pénalités pourront être appliquées ou le site web pourra être supprimé. Nous vous encourageons donc à régler la facture à temps pour éviter tout désagrément.";

export const InvoiceForm = ({ onUpdate, invoiceNumber }: InvoiceFormProps) => {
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
    { id: crypto.randomUUID(), designation: '', priceHT: 0 }
  ]);

  const updateParent = (updates: Partial<Invoice>) => {
    const total = items.reduce((sum, item) => sum + (item.priceHT || 0), 0);
    onUpdate({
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
      ...updates,
    });
  };

  const handleFieldChange = (field: string, value: any) => {
    switch (field) {
      case 'documentType':
        setDocumentType(value);
        updateParent({ documentType: value });
        break;
      case 'clientName':
        setClientName(value);
        updateParent({ clientName: value });
        break;
      case 'clientWebsite':
        setClientWebsite(value);
        updateParent({ clientWebsite: value });
        break;
      case 'clientTVA':
        setClientTVA(value);
        updateParent({ clientTVA: value });
        break;
      case 'paymentStatus':
        setPaymentStatus(value);
        updateParent({ paymentStatus: value });
        break;
      case 'currency':
        setCurrency(value);
        updateParent({ currency: value });
        break;
      case 'date':
        setDate(value);
        updateParent({ date: value });
        break;
      case 'paymentMethod':
        setPaymentMethod(value);
        updateParent({ paymentMethod: value });
        break;
      case 'note':
        setNote(value);
        updateParent({ note: value });
        break;
    }
  };

  const addItem = () => {
    const newItems = [...items, { id: crypto.randomUUID(), designation: '', priceHT: 0 }];
    setItems(newItems);
    updateParent({ items: newItems });
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      const newItems = items.filter(item => item.id !== id);
      setItems(newItems);
      updateParent({ items: newItems });
    }
  };

  const updateItem = (id: string, field: 'designation' | 'priceHT', value: string | number) => {
    const newItems = items.map(item =>
      item.id === id ? { ...item, [field]: field === 'priceHT' ? Number(value) : value } : item
    );
    setItems(newItems);
    updateParent({ items: newItems });
  };

  const total = items.reduce((sum, item) => sum + (item.priceHT || 0), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Document Type */}
      <div className="space-y-2">
        <Label className="text-foreground font-medium">Type de document</Label>
        <Select value={documentType} onValueChange={(v) => handleFieldChange('documentType', v)}>
          <SelectTrigger className="input-oredy">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="facture">Facture</SelectItem>
            <SelectItem value="proforma">Facture Proforma</SelectItem>
            <SelectItem value="recu">Reçu</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Invoice Number (read-only) */}
      <div className="space-y-2">
        <Label className="text-foreground font-medium">Numéro de document</Label>
        <Input 
          value={invoiceNumber} 
          readOnly 
          className="input-oredy bg-muted cursor-not-allowed"
        />
      </div>

      {/* Client Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-foreground font-medium">Nom du client *</Label>
          <Input
            value={clientName}
            onChange={(e) => handleFieldChange('clientName', e.target.value)}
            placeholder="Nom ou entreprise"
            className="input-oredy"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-foreground font-medium">Site web</Label>
          <Input
            value={clientWebsite}
            onChange={(e) => handleFieldChange('clientWebsite', e.target.value)}
            placeholder="www.exemple.com"
            className="input-oredy"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-foreground font-medium">Numéro TVA</Label>
          <Input
            value={clientTVA}
            onChange={(e) => handleFieldChange('clientTVA', e.target.value)}
            placeholder="Numéro TVA (optionnel)"
            className="input-oredy"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-foreground font-medium">Statut de paiement</Label>
          <Select value={paymentStatus} onValueChange={(v) => handleFieldChange('paymentStatus', v)}>
            <SelectTrigger className="input-oredy">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unpaid">À Payer</SelectItem>
              <SelectItem value="paid">Payé</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Date and Currency */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-foreground font-medium">Date</Label>
          <Input
            type="date"
            value={date}
            onChange={(e) => handleFieldChange('date', e.target.value)}
            className="input-oredy"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-foreground font-medium">Devise</Label>
          <Select value={currency} onValueChange={(v) => handleFieldChange('currency', v)}>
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

      {/* Items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label className="text-foreground font-medium text-lg">Désignations</Label>
          <Button onClick={addItem} size="sm" className="btn-oredy gap-2">
            <Plus className="w-4 h-4" />
            Ajouter une ligne
          </Button>
        </div>
        
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={item.id} className="flex gap-3 items-start animate-scale-in">
              <div className="flex-1">
                <Input
                  value={item.designation}
                  onChange={(e) => updateItem(item.id, 'designation', e.target.value)}
                  placeholder={`Désignation ${index + 1}`}
                  className="input-oredy"
                />
              </div>
              <div className="w-32">
                <Input
                  type="number"
                  value={item.priceHT || ''}
                  onChange={(e) => updateItem(item.id, 'priceHT', e.target.value)}
                  placeholder="Prix HT"
                  className="input-oredy"
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => removeItem(item.id)}
                disabled={items.length === 1}
                className="text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>

        {/* Total */}
        <div className="flex justify-end pt-4 border-t border-border">
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="text-2xl font-bold text-primary">
              {total} {currency}
            </p>
          </div>
        </div>
      </div>

      {/* Payment Method */}
      <div className="space-y-2">
        <Label className="text-foreground font-medium">Méthode de paiement</Label>
        <Select value={paymentMethod} onValueChange={(v) => handleFieldChange('paymentMethod', v)}>
          <SelectTrigger className="input-oredy">
            <SelectValue placeholder="Sélectionner une méthode" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Virement bancaire">Virement bancaire</SelectItem>
            <SelectItem value="Mobile Money">Mobile Money</SelectItem>
            <SelectItem value="Espèces">Espèces</SelectItem>
            <SelectItem value="PayPal">PayPal</SelectItem>
            <SelectItem value="Carte bancaire">Carte bancaire</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Note */}
      <div className="space-y-2">
        <Label className="text-foreground font-medium">Note</Label>
        <Textarea
          value={note}
          onChange={(e) => handleFieldChange('note', e.target.value)}
          placeholder="Ajouter une note..."
          className="input-oredy min-h-[100px] resize-none"
        />
      </div>
    </div>
  );
};
