import { useState, useRef } from 'react';
import { Plus, Edit, Trash2, Eye, Upload, Palette } from 'lucide-react';
import { toast } from 'sonner';
import { useTemplates, DEFAULT_TEMPLATE } from '@/hooks/useTemplates';
import { useFileUpload } from '@/hooks/useFileUpload';
import { DocumentTemplate, DocumentType } from '@/types/invoice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import InvoicePreview from '@/components/invoice/InvoicePreview';

const documentTypeLabels = {
  facture: 'Facture',
  proforma: 'Proforma',
  recu: 'Reçu',
};

export default function Templates() {
  const { templates, loading, createTemplate, updateTemplate, deleteTemplate } = useTemplates();
  const { uploadFile, uploading } = useFileUpload();
  const [showEditor, setShowEditor] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<DocumentTemplate | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('facture');
  const [primaryColor, setPrimaryColor] = useState('#0EA5E9');
  const [secondaryColor, setSecondaryColor] = useState('#14B8A6');
  const [headerBgColor, setHeaderBgColor] = useState('#0c2d48');
  const [accentColor, setAccentColor] = useState('#1e3a5f');
  const [showCurves, setShowCurves] = useState(true);
  const [showFooter, setShowFooter] = useState(true);
  const [footerWebsite, setFooterWebsite] = useState('www.oredytech.com');
  const [footerPhone, setFooterPhone] = useState('+243 851 006 476');
  const [footerEmail, setFooterEmail] = useState('contact@oredytech.com');
  const [headerTitle, setHeaderTitle] = useState('OREDY TECHNOLOGIES');
  const [customNumberPrefix, setCustomNumberPrefix] = useState('');
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState(1);
  const [signatureSize, setSignatureSize] = useState(120);
  const [logoSize, setLogoSize] = useState(64);
  const [logoUrl, setLogoUrl] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setName('');
    setDocumentType('facture');
    setPrimaryColor('#0EA5E9');
    setSecondaryColor('#14B8A6');
    setHeaderBgColor('#0c2d48');
    setAccentColor('#1e3a5f');
    setShowCurves(true);
    setShowFooter(true);
    setFooterWebsite('www.oredytech.com');
    setFooterPhone('+243 851 006 476');
    setFooterEmail('contact@oredytech.com');
    setHeaderTitle('OREDY TECHNOLOGIES');
    setCustomNumberPrefix('');
    setNextInvoiceNumber(1);
    setSignatureSize(120);
    setLogoSize(64);
    setLogoUrl('');
    setSignatureUrl('');
    setIsDefault(false);
    setEditingTemplate(null);
  };

  const loadTemplate = (template: DocumentTemplate) => {
    setName(template.name);
    setDocumentType(template.documentType);
    setPrimaryColor(template.primaryColor);
    setSecondaryColor(template.secondaryColor);
    setHeaderBgColor(template.headerBgColor);
    setAccentColor(template.accentColor);
    setShowCurves(template.showCurves);
    setShowFooter(template.showFooter);
    setFooterWebsite(template.footerWebsite || '');
    setFooterPhone(template.footerPhone || '');
    setFooterEmail(template.footerEmail || '');
    setHeaderTitle(template.headerTitle || '');
    setCustomNumberPrefix(template.customNumberPrefix);
    setNextInvoiceNumber(template.nextInvoiceNumber);
    setSignatureSize(template.signatureSize);
    setLogoSize(template.logoSize);
    setLogoUrl(template.logoUrl || '');
    setSignatureUrl(template.signatureUrl || '');
    setIsDefault(template.isDefault);
    setEditingTemplate(template);
  };

  const handleOpenEditor = (template?: DocumentTemplate) => {
    if (template) {
      loadTemplate(template);
    } else {
      resetForm();
    }
    setShowEditor(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Entrez un nom pour le modèle');
      return;
    }

    const templateData = {
      name,
      documentType,
      primaryColor,
      secondaryColor,
      headerBgColor,
      accentColor,
      showCurves,
      showFooter,
      footerWebsite,
      footerPhone,
      footerEmail,
      headerTitle,
      customNumberPrefix,
      nextInvoiceNumber,
      signatureSize,
      logoSize,
      logoUrl,
      signatureUrl,
      isDefault,
      paperFormat: 'A4',
    };

    if (editingTemplate) {
      await updateTemplate(editingTemplate.id, templateData);
    } else {
      await createTemplate(templateData);
    }

    setShowEditor(false);
    resetForm();
  };

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Supprimer le modèle "${name}" ?`)) {
      await deleteTemplate(id);
    }
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'logo' | 'signature'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = await uploadFile(file, type);
    if (url) {
      if (type === 'logo') {
        setLogoUrl(url);
      } else {
        setSignatureUrl(url);
      }
      toast.success(`${type === 'logo' ? 'Logo' : 'Signature'} téléchargé`);
    }
  };

  // Create a preview template object
  const currentTemplatePreview: DocumentTemplate = {
    id: editingTemplate?.id || 'preview',
    userId: '',
    name,
    documentType,
    primaryColor,
    secondaryColor,
    headerBgColor,
    accentColor,
    showCurves,
    showFooter,
    footerWebsite,
    footerPhone,
    footerEmail,
    headerTitle,
    customNumberPrefix,
    nextInvoiceNumber,
    signatureSize,
    logoSize,
    logoUrl,
    signatureUrl,
    isDefault,
    paperFormat: 'A4',
    createdAt: '',
    updatedAt: '',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Mes modèles</h1>
          <p className="text-muted-foreground mt-1">
            Créez et personnalisez vos modèles de documents
          </p>
        </div>
        <Button onClick={() => handleOpenEditor()} className="btn-oredy gap-2">
          <Plus className="w-4 h-4" />
          Nouveau modèle
        </Button>
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {templates.map((template) => (
          <div
            key={template.id}
            className="bg-card rounded-xl border shadow-sm overflow-hidden hover:shadow-lg transition-shadow"
          >
            <div
              className="h-32 relative"
              style={{
                background: `linear-gradient(135deg, ${template.headerBgColor}, ${template.accentColor})`,
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-white text-lg font-bold">{template.headerTitle}</span>
              </div>
              {template.isDefault && (
                <span className="absolute top-2 right-2 bg-white/20 text-white text-xs px-2 py-1 rounded-full">
                  Par défaut
                </span>
              )}
            </div>
            <div className="p-4">
              <h3 className="font-semibold text-lg">{template.name}</h3>
              <p className="text-sm text-muted-foreground">
                {documentTypeLabels[template.documentType]}
              </p>
              <div className="flex gap-2 mt-3">
                <div
                  className="w-6 h-6 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: template.primaryColor }}
                />
                <div
                  className="w-6 h-6 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: template.secondaryColor }}
                />
                <div
                  className="w-6 h-6 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: template.headerBgColor }}
                />
              </div>
              <div className="flex gap-2 mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewTemplate(template)}
                  className="flex-1"
                >
                  <Eye className="w-4 h-4 mr-1" />
                  Aperçu
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenEditor(template)}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDelete(template.id, template.name)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}

        {templates.length === 0 && (
          <div className="col-span-full text-center py-16">
            <Palette className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">Aucun modèle personnalisé</p>
            <Button onClick={() => handleOpenEditor()} className="btn-oredy mt-4">
              Créer votre premier modèle
            </Button>
          </div>
        )}
      </div>

      {/* Template Editor Dialog */}
      <Dialog open={showEditor} onOpenChange={setShowEditor}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? 'Modifier le modèle' : 'Créer un modèle'}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Form */}
            <div className="space-y-6 max-h-[70vh] overflow-auto pr-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nom du modèle *</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Mon modèle"
                    className="input-oredy"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Type de document</Label>
                  <Select
                    value={documentType}
                    onValueChange={(v) => setDocumentType(v as DocumentType)}
                  >
                    <SelectTrigger className="input-oredy">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="facture">Facture</SelectItem>
                      <SelectItem value="proforma">Proforma</SelectItem>
                      <SelectItem value="recu">Reçu</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Branding */}
              <div className="space-y-4">
                <h4 className="font-semibold flex items-center gap-2">
                  <Palette className="w-4 h-4" />
                  Identité visuelle
                </h4>

                <div className="space-y-2">
                  <Label>Titre en-tête</Label>
                  <Input
                    value={headerTitle}
                    onChange={(e) => setHeaderTitle(e.target.value)}
                    placeholder="VOTRE ENTREPRISE"
                    className="input-oredy"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Logo</Label>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'logo')}
                    />
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploading}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {logoUrl ? 'Changer' : 'Télécharger'}
                    </Button>
                    {logoUrl && (
                      <img src={logoUrl} alt="Logo" className="h-12 object-contain mt-2" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Signature</Label>
                    <input
                      ref={signatureInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'signature')}
                    />
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => signatureInputRef.current?.click()}
                      disabled={uploading}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {signatureUrl ? 'Changer' : 'Télécharger'}
                    </Button>
                    {signatureUrl && (
                      <img
                        src={signatureUrl}
                        alt="Signature"
                        className="h-12 object-contain mt-2"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Taille logo: {logoSize}px</Label>
                    <Slider
                      value={[logoSize]}
                      onValueChange={(v) => setLogoSize(v[0])}
                      min={32}
                      max={128}
                      step={8}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Taille signature: {signatureSize}px</Label>
                    <Slider
                      value={[signatureSize]}
                      onValueChange={(v) => setSignatureSize(v[0])}
                      min={64}
                      max={200}
                      step={8}
                    />
                  </div>
                </div>
              </div>

              {/* Colors */}
              <div className="space-y-4">
                <h4 className="font-semibold">Couleurs</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Couleur principale</Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-12 h-10 rounded cursor-pointer"
                      />
                      <Input
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="input-oredy flex-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Couleur secondaire</Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="w-12 h-10 rounded cursor-pointer"
                      />
                      <Input
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="input-oredy flex-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Fond en-tête</Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={headerBgColor}
                        onChange={(e) => setHeaderBgColor(e.target.value)}
                        className="w-12 h-10 rounded cursor-pointer"
                      />
                      <Input
                        value={headerBgColor}
                        onChange={(e) => setHeaderBgColor(e.target.value)}
                        className="input-oredy flex-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Accent</Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="w-12 h-10 rounded cursor-pointer"
                      />
                      <Input
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="input-oredy flex-1"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="space-y-4">
                <h4 className="font-semibold">Pied de page</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Site web</Label>
                    <Input
                      value={footerWebsite}
                      onChange={(e) => setFooterWebsite(e.target.value)}
                      className="input-oredy"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Téléphone</Label>
                    <Input
                      value={footerPhone}
                      onChange={(e) => setFooterPhone(e.target.value)}
                      className="input-oredy"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      value={footerEmail}
                      onChange={(e) => setFooterEmail(e.target.value)}
                      className="input-oredy"
                    />
                  </div>
                </div>
              </div>

              {/* Numbering */}
              <div className="space-y-4">
                <h4 className="font-semibold">Numérotation</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Préfixe personnalisé</Label>
                    <Input
                      value={customNumberPrefix}
                      onChange={(e) => setCustomNumberPrefix(e.target.value)}
                      placeholder="FAC-2024-"
                      className="input-oredy"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Prochain numéro</Label>
                    <Input
                      type="number"
                      value={nextInvoiceNumber}
                      onChange={(e) => setNextInvoiceNumber(Number(e.target.value))}
                      min={1}
                      className="input-oredy"
                    />
                  </div>
                </div>
              </div>

              {/* Options */}
              <div className="space-y-4">
                <h4 className="font-semibold">Options</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Afficher les courbes décoratives</Label>
                    <Switch checked={showCurves} onCheckedChange={setShowCurves} />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Afficher le pied de page</Label>
                    <Switch checked={showFooter} onCheckedChange={setShowFooter} />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Modèle par défaut pour ce type</Label>
                    <Switch checked={isDefault} onCheckedChange={setIsDefault} />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowEditor(false)} className="flex-1">
                  Annuler
                </Button>
                <Button onClick={handleSave} className="flex-1 btn-oredy">
                  {editingTemplate ? 'Mettre à jour' : 'Créer'}
                </Button>
              </div>
            </div>

            {/* Preview */}
            <div className="bg-muted/50 rounded-xl p-4 overflow-auto max-h-[70vh]">
              <p className="text-sm text-muted-foreground mb-4 text-center">Aperçu en temps réel</p>
              <div className="transform scale-[0.45] origin-top">
                <InvoicePreview
                  invoice={{
                    documentType,
                    invoiceNumber: `${customNumberPrefix}${String(nextInvoiceNumber).padStart(6, '0')}`,
                    clientName: 'Client Exemple',
                    clientWebsite: 'www.exemple.com',
                    clientTVA: 'TVA123456',
                    paymentStatus: 'unpaid',
                    currency: 'USD',
                    date: new Date().toISOString().split('T')[0],
                    paymentMethod: 'Virement bancaire',
                    note: 'Note exemple pour le document',
                    total: 1500,
                    items: [
                      {
                        id: '1',
                        designation: 'Service exemple',
                        description: 'Description détaillée du service',
                        priceHT: 1000,
                        quantity: 1,
                        sortOrder: 0,
                      },
                      {
                        id: '2',
                        designation: 'Autre service',
                        priceHT: 500,
                        quantity: 1,
                        sortOrder: 1,
                      },
                    ],
                  }}
                  template={currentTemplatePreview}
                />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!previewTemplate} onOpenChange={() => setPreviewTemplate(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Aperçu - {previewTemplate?.name}</DialogTitle>
          </DialogHeader>
          {previewTemplate && (
            <div className="transform scale-[0.65] origin-top">
              <InvoicePreview
                invoice={{
                  documentType: previewTemplate.documentType,
                  invoiceNumber: `${previewTemplate.customNumberPrefix}${String(previewTemplate.nextInvoiceNumber).padStart(6, '0')}`,
                  clientName: 'Client Exemple',
                  paymentStatus: 'paid',
                  currency: 'USD',
                  total: 2500,
                  items: [
                    { id: '1', designation: 'Service 1', priceHT: 1500, quantity: 1, sortOrder: 0 },
                    { id: '2', designation: 'Service 2', priceHT: 1000, quantity: 1, sortOrder: 1 },
                  ],
                }}
                template={previewTemplate}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
