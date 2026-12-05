import { useState, useRef } from 'react';
import { Plus, Edit, Trash2, Eye, Upload, Palette, FileText, Type, Layout, Shield, Copy, Stamp, Droplets, Image, MoveHorizontal, Layers, Move } from 'lucide-react';
import { toast } from 'sonner';
import { useOfflineTemplates, DEFAULT_TEMPLATE } from '@/hooks/useOfflineTemplates';
import { useAdminTemplates } from '@/hooks/useAdminTemplates';
import { useFileUpload } from '@/hooks/useFileUpload';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { DocumentTemplate, DocumentType, PaperFormat, FontFamily, PAPER_FORMATS, FONT_FAMILIES, WatermarkConfig, CurveStyle, CURVE_STYLES, ElementPosition, HeaderLayout, HEADER_LAYOUTS, FooterAlignment, FOOTER_ALIGNMENTS, FooterInfoPlacement } from '@/types/invoice';
import FreeTemplateEditor from '@/components/templates/FreeTemplateEditor';
import { createStarterFreeElements, normalizeFreeElements, type FreeTemplateElement } from '@/lib/freeTemplate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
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

const documentTypeLabels: Record<DocumentType, string> = {
  facture: 'Facture',
  proforma: 'Proforma',
  recu: 'Reçu',
  devis: 'Devis',
  bon_commande: 'Bon de Commande',
  bon_livraison: 'Bon de Livraison',
  avoir: 'Avoir',
  bon_retour: 'Bon de Retour',
};

export default function Templates() {
  const { templates, loading, createTemplate, updateTemplate, deleteTemplate } = useOfflineTemplates();
  const { adminTemplates, loading: adminLoading, isAdmin, createAdminTemplate, updateAdminTemplate, deleteAdminTemplate } = useAdminTemplates();
  const { uploadFile, uploading } = useFileUpload();
  const { profile } = useOfflineProfile();
  const [showEditor, setShowEditor] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<DocumentTemplate | null>(null);
  const [activeTab, setActiveTab] = useState<'my-templates' | 'admin-templates'>('my-templates');
  const [isCreatingAdminTemplate, setIsCreatingAdminTemplate] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'automatic' | 'free'>('automatic');
  const [canvasElements, setCanvasElements] = useState<FreeTemplateElement[]>([]);
  const [canvasBackground, setCanvasBackground] = useState('#ffffff');

  // Form state
  const [name, setName] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('facture');
  const [primaryColor, setPrimaryColor] = useState('#10B981');
  const [secondaryColor, setSecondaryColor] = useState('#0EA5E9');
  const [headerBgColor, setHeaderBgColor] = useState('#065F46');
  const [accentColor, setAccentColor] = useState('#059669');
  const [showCurves, setShowCurves] = useState(true);
  const [showFooter, setShowFooter] = useState(true);
  const [footerWebsite, setFooterWebsite] = useState('www.facelect.com');
  const [footerPhone, setFooterPhone] = useState('+243 851 006 476');
  const [footerEmail, setFooterEmail] = useState('contact@facelect.com');
  const [headerTitle, setHeaderTitle] = useState('FACELECT');
  const [customNumberPrefix, setCustomNumberPrefix] = useState('');
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState(1);
  const [signatureSize, setSignatureSize] = useState(120);
  const [logoSize, setLogoSize] = useState(64);
  const [logoUrl, setLogoUrl] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [paperFormat, setPaperFormat] = useState<PaperFormat>('A4');
  const [fontFamily, setFontFamily] = useState<FontFamily>('Inter');
  const [textColor, setTextColor] = useState('#1f2937');
  const [headerTextColor, setHeaderTextColor] = useState('#ffffff');
  const [tableHeaderTextColor, setTableHeaderTextColor] = useState('#ffffff');
  const [footerTextColor, setFooterTextColor] = useState('#6b7280');
  const [marginTop, setMarginTop] = useState(20);
  const [marginBottom, setMarginBottom] = useState(20);
  const [marginLeft, setMarginLeft] = useState(20);
  const [marginRight, setMarginRight] = useState(20);
  const [headerHeight, setHeaderHeight] = useState(80);
  const [footerHeight, setFooterHeight] = useState(60);
  const [stampUrl, setStampUrl] = useState('');
  const [stampSize, setStampSize] = useState(80);
  // Watermark
  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIEL');
  const [watermarkColor, setWatermarkColor] = useState('#cccccc');
  const [watermarkOpacity, setWatermarkOpacity] = useState(15);
  const [watermarkFontSize, setWatermarkFontSize] = useState(60);
  const [watermarkRotation, setWatermarkRotation] = useState(-30);
  const [watermarkRepeat, setWatermarkRepeat] = useState(false);
  const [watermarkImageUrl, setWatermarkImageUrl] = useState('');
  const [watermarkUseImage, setWatermarkUseImage] = useState(false);
  const [curveStyle, setCurveStyle] = useState<CurveStyle>('wave');
  const [signaturePosition, setSignaturePosition] = useState<ElementPosition>('right');
  const [headerLayout, setHeaderLayout] = useState<HeaderLayout>('left');
  const [signatureStampOverlap, setSignatureStampOverlap] = useState(false);
  const [signatureStampOffsetX, setSignatureStampOffsetX] = useState(0);
  const [signatureStampOffsetY, setSignatureStampOffsetY] = useState(0);
  const [footerAlignment, setFooterAlignment] = useState<FooterAlignment>('center');
  const [footerInfoPlacement, setFooterInfoPlacement] = useState<FooterInfoPlacement>('footer');
  const logoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);
  const watermarkImageInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setName(''); setDocumentType('facture');
    setPrimaryColor('#10B981'); setSecondaryColor('#0EA5E9');
    setHeaderBgColor('#065F46'); setAccentColor('#059669');
    setShowCurves(true); setShowFooter(true);
    setFooterWebsite(profile?.companyWebsite || '');
    setFooterPhone(profile?.companyPhone || '');
    setFooterEmail(profile?.companyEmail || '');
    setHeaderTitle(profile?.companyName || '');
    setCustomNumberPrefix(''); setNextInvoiceNumber(1);
    setSignatureSize(120); setLogoSize(64);
    setLogoUrl(''); setSignatureUrl(''); setStampUrl(''); setStampSize(80);
    setIsDefault(false); setPaperFormat('A4'); setFontFamily('Inter');
    setTextColor('#1f2937'); setHeaderTextColor('#ffffff');
    setTableHeaderTextColor('#ffffff'); setFooterTextColor('#6b7280');
    setMarginTop(20); setMarginBottom(20);
    setMarginLeft(20); setMarginRight(20);
    setHeaderHeight(80); setFooterHeight(60);
    setWatermarkEnabled(false); setWatermarkText('CONFIDENTIEL');
    setWatermarkColor('#cccccc'); setWatermarkOpacity(15);
    setWatermarkFontSize(60); setWatermarkRotation(-30); setWatermarkRepeat(false);
    setWatermarkImageUrl(''); setWatermarkUseImage(false);
    setCurveStyle('wave'); setSignaturePosition('right');
    setHeaderLayout('left'); setSignatureStampOverlap(false);
    setSignatureStampOffsetX(0); setSignatureStampOffsetY(0);
    setFooterAlignment('center'); setFooterInfoPlacement('footer');
    setLayoutMode('automatic'); setCanvasElements([]); setCanvasBackground('#ffffff');
    setEditingTemplate(null);
  };

  const loadTemplate = (template: DocumentTemplate) => {
    setName(template.name); setDocumentType(template.documentType);
    setPrimaryColor(template.primaryColor); setSecondaryColor(template.secondaryColor);
    setHeaderBgColor(template.headerBgColor); setAccentColor(template.accentColor);
    setShowCurves(template.showCurves); setShowFooter(template.showFooter);
    setFooterWebsite(template.footerWebsite || ''); setFooterPhone(template.footerPhone || '');
    setFooterEmail(template.footerEmail || ''); setHeaderTitle(template.headerTitle || '');
    setCustomNumberPrefix(template.customNumberPrefix); setNextInvoiceNumber(template.nextInvoiceNumber);
    setSignatureSize(template.signatureSize); setLogoSize(template.logoSize);
    setLogoUrl(template.logoUrl || ''); setSignatureUrl(template.signatureUrl || '');
    setStampUrl((template as any).stampUrl || ''); setStampSize((template as any).stampSize || 80);
    setIsDefault(template.isDefault); setPaperFormat(template.paperFormat);
    setFontFamily(template.fontFamily);
    setTextColor(template.textColor || '#1f2937'); setHeaderTextColor(template.headerTextColor || '#ffffff');
    setTableHeaderTextColor(template.tableHeaderTextColor || '#ffffff'); setFooterTextColor(template.footerTextColor || '#6b7280');
    setMarginTop(template.marginTop); setMarginBottom(template.marginBottom);
    setMarginLeft(template.marginLeft); setMarginRight(template.marginRight);
    setHeaderHeight(template.headerHeight); setFooterHeight(template.footerHeight);
    // Watermark
    const wm = template.watermark;
    setWatermarkEnabled(wm?.enabled || false); setWatermarkText(wm?.text || 'CONFIDENTIEL');
    setWatermarkColor(wm?.color || '#cccccc'); setWatermarkOpacity(wm?.opacity || 15);
    setWatermarkFontSize(wm?.fontSize || 60); setWatermarkRotation(wm?.rotation || -30);
    setWatermarkRepeat(wm?.repeat || false); setWatermarkImageUrl(wm?.imageUrl || '');
    setWatermarkUseImage(wm?.useImage || false);
    setCurveStyle(template.curveStyle || 'wave');
    setSignaturePosition(template.signaturePosition || 'right');
    setHeaderLayout(template.headerLayout || 'left');
    setSignatureStampOverlap(template.signatureStampOverlap || false);
    setSignatureStampOffsetX(template.signatureStampOffsetX || 0);
    setSignatureStampOffsetY(template.signatureStampOffsetY || 0);
    setFooterAlignment(template.footerAlignment || 'center');
    setFooterInfoPlacement(template.footerInfoPlacement || 'footer');
    setLayoutMode(template.layoutMode || 'automatic');
    setCanvasElements(normalizeFreeElements(template.canvasElements));
    setCanvasBackground(template.canvasBackground || '#ffffff');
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

    const watermarkConfig: WatermarkConfig | undefined = watermarkEnabled ? {
      enabled: watermarkEnabled, text: watermarkText, color: watermarkColor,
      opacity: watermarkOpacity, fontSize: watermarkFontSize, rotation: watermarkRotation, repeat: watermarkRepeat,
      imageUrl: watermarkImageUrl || undefined, useImage: watermarkUseImage,
    } : undefined;

    const templateData: Omit<DocumentTemplate, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
      name, documentType, primaryColor, secondaryColor, headerBgColor, accentColor,
      showCurves, showFooter, footerWebsite, footerPhone, footerEmail, headerTitle,
      customNumberPrefix, nextInvoiceNumber, signatureSize, logoSize, logoUrl, signatureUrl,
      isDefault, paperFormat, fontFamily, textColor, headerTextColor, tableHeaderTextColor, footerTextColor,
      marginTop, marginBottom, marginLeft, marginRight, headerHeight, footerHeight,
      stampUrl, stampSize, curveStyle, signaturePosition, headerLayout,
      signatureStampOverlap, signatureStampOffsetX, signatureStampOffsetY,
      footerAlignment, footerInfoPlacement,
      layoutMode, canvasElements, canvasBackground,
      watermark: watermarkConfig,
      isAdminTemplate: isCreatingAdminTemplate,
    };

    if (editingTemplate) {
      if (editingTemplate.isAdminTemplate && isAdmin) {
        await updateAdminTemplate(editingTemplate.id, templateData);
        toast.success('Modèle admin mis à jour');
      } else {
        await updateTemplate(editingTemplate.id, templateData);
      }
    } else {
      if (isCreatingAdminTemplate && isAdmin) {
        await createAdminTemplate(templateData);
        toast.success('Modèle admin créé avec succès');
      } else {
        await createTemplate(templateData);
      }
    }

    setShowEditor(false);
    setIsCreatingAdminTemplate(false);
    resetForm();
  };

  const handleDelete = async (id: string, templateName: string, isAdminTpl?: boolean) => {
    if (confirm(`Supprimer le modèle "${templateName}" ?`)) {
      if (isAdminTpl && isAdmin) {
        await deleteAdminTemplate(id);
        toast.success('Modèle admin supprimé');
      } else {
        await deleteTemplate(id);
      }
    }
  };

  // Copy admin template to user's templates
  const handleCopyAdminTemplate = async (template: DocumentTemplate) => {
    // Ready-made templates are filled with the user's own identity (logo, seal, signature, contacts).
    const own = templates.filter(t => !t.isAdminTemplate);
    const identity = own.find(t => t.isDefault && (t.logoUrl || t.signatureUrl || t.stampUrl)) || own.find(t => t.logoUrl || t.signatureUrl || t.stampUrl);
    const newTemplate = {
      ...template,
      logoUrl: identity?.logoUrl || '',
      signatureUrl: identity?.signatureUrl || '',
      stampUrl: identity?.stampUrl || '',
      headerTitle: profile?.companyName || identity?.headerTitle || template.headerTitle,
      footerPhone: profile?.companyPhone || identity?.footerPhone || '',
      footerEmail: profile?.companyEmail || identity?.footerEmail || '',
      footerWebsite: identity?.footerWebsite || '',
      name: `${template.name} (Copie)`,
      isAdminTemplate: false,
      isDefault: false,
    };
    await createTemplate(newTemplate);
    toast.success('Modèle copié dans vos modèles personnels');
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'logo' | 'signature' | 'stamp' | 'watermark'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Check size for watermark (2MB limit)
    if (type === 'watermark' && file.size > 2 * 1024 * 1024) {
      toast.error('L\'image du filigrane doit être inférieure à 2 Mo');
      return;
    }

    const uploadType = (type === 'stamp' || type === 'watermark') ? 'signature' : type;
    const url = await uploadFile(file, uploadType);
    if (url) {
      if (type === 'logo') setLogoUrl(url);
      else if (type === 'signature') setSignatureUrl(url);
      else if (type === 'stamp') setStampUrl(url);
      else if (type === 'watermark') setWatermarkImageUrl(url);
      toast.success(`${type === 'logo' ? 'Logo' : type === 'signature' ? 'Signature' : type === 'stamp' ? 'Cachet' : 'Filigrane'} téléchargé`);
    }
  };

  const currentTemplatePreview: DocumentTemplate = {
    id: editingTemplate?.id || 'preview', userId: '', name, documentType,
    primaryColor, secondaryColor, headerBgColor, accentColor,
    showCurves, showFooter, footerWebsite, footerPhone, footerEmail, headerTitle,
    customNumberPrefix, nextInvoiceNumber, signatureSize, logoSize, logoUrl, signatureUrl,
    isDefault, paperFormat, fontFamily, textColor, headerTextColor, tableHeaderTextColor, footerTextColor,
    marginTop, marginBottom, marginLeft, marginRight, headerHeight, footerHeight,
    stampUrl, stampSize, curveStyle, signaturePosition, headerLayout,
    signatureStampOverlap, signatureStampOffsetX, signatureStampOffsetY,
    footerAlignment, footerInfoPlacement,
    layoutMode, canvasElements, canvasBackground,
    watermark: watermarkEnabled ? { enabled: watermarkEnabled, text: watermarkText, color: watermarkColor, opacity: watermarkOpacity, fontSize: watermarkFontSize, rotation: watermarkRotation, repeat: watermarkRepeat, imageUrl: watermarkImageUrl || undefined, useImage: watermarkUseImage } : undefined,
    isAdminTemplate: false, createdAt: '', updatedAt: '',
  };

  // Get paper formats based on document type
  const availableFormats = Object.entries(PAPER_FORMATS).filter(([_, config]) => {
    if (documentType === 'recu') return config.category === 'receipt';
    return config.category === 'invoice';
  });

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
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Modèles de documents</h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Créez et personnalisez vos modèles de documents
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <Button 
              onClick={() => {
                setIsCreatingAdminTemplate(true);
                handleOpenEditor();
              }} 
              variant="outline"
              className="gap-2"
            >
              <Shield className="w-4 h-4" />
              Modèle Admin
            </Button>
          )}
          <Button onClick={() => { setIsCreatingAdminTemplate(activeTab === 'admin-templates' && isAdmin); handleOpenEditor(); }} className="btn-facelect gap-2">
            <Plus className="w-4 h-4" />
            {activeTab === 'admin-templates' && isAdmin ? 'Nouveau modèle prêt à l’emploi' : 'Nouveau modèle'}
          </Button>
        </div>
      </div>

      {/* Tabs for My Templates and Admin Templates */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'my-templates' | 'admin-templates')} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="my-templates" className="gap-2">
            <Palette className="w-4 h-4" />
            Mes modèles
          </TabsTrigger>
          <TabsTrigger value="admin-templates" className="gap-2">
            <Shield className="w-4 h-4" />
            Modèles prêts à l’emploi
          </TabsTrigger>
        </TabsList>

        {/* My Templates Tab */}
        <TabsContent value="my-templates">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {templates.filter(t => !t.isAdminTemplate).map((template) => (
              <div
                key={template.id}
                className="bg-card rounded-xl border shadow-sm overflow-hidden hover:shadow-lg transition-shadow"
              >
                <div
                  className="h-24 md:h-32 relative"
                  style={{
                    background: `linear-gradient(135deg, ${template.headerBgColor}, ${template.accentColor})`,
                  }}
                >
                  <div className="absolute inset-0 flex items-center justify-center p-2">
                    <span className="text-white text-sm md:text-lg font-bold text-center">{template.headerTitle}</span>
                  </div>
                  {template.isDefault && (
                    <span className="absolute top-2 right-2 bg-white/20 text-white text-xs px-2 py-1 rounded-full">
                      Par défaut
                    </span>
                  )}
                  <span className="absolute bottom-2 left-2 bg-black/30 text-white text-xs px-2 py-1 rounded">
                    {PAPER_FORMATS[template.paperFormat]?.name || template.paperFormat}
                  </span>
                </div>
                <div className="p-3 md:p-4">
                  <h3 className="font-semibold text-base md:text-lg">{template.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {documentTypeLabels[template.documentType]}
                  </p>
                  <div className="flex gap-2 mt-3">
                    <div
                      className="w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-white shadow"
                      style={{ backgroundColor: template.primaryColor }}
                    />
                    <div
                      className="w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-white shadow"
                      style={{ backgroundColor: template.secondaryColor }}
                    />
                    <div
                      className="w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-white shadow"
                      style={{ backgroundColor: template.headerBgColor }}
                    />
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewTemplate(template)}
                      className="flex-1 text-xs md:text-sm"
                    >
                      <Eye className="w-3 h-3 md:w-4 md:h-4 mr-1" />
                      Aperçu
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEditor(template)}
                    >
                      <Edit className="w-3 h-3 md:w-4 md:h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(template.id, template.name)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3 md:w-4 md:h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}

            {templates.filter(t => !t.isAdminTemplate).length === 0 && (
              <div className="col-span-full text-center py-16">
                <Palette className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <p className="text-muted-foreground">Aucun modèle personnalisé</p>
                <Button onClick={() => handleOpenEditor()} className="btn-facelect mt-4">
                  Créer votre premier modèle
                </Button>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Admin Templates Tab */}
        <TabsContent value="admin-templates">
          {adminLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {adminTemplates.map((template) => (
                <div
                  key={template.id}
                  className="bg-card rounded-xl border shadow-sm overflow-hidden hover:shadow-lg transition-shadow relative"
                >
                  <Badge 
                    variant="secondary" 
                    className="absolute top-2 left-2 z-10 bg-primary/90 text-primary-foreground"
                  >
                    <Shield className="w-3 h-3 mr-1" />
                    Prêt à l’emploi
                  </Badge>
                  <div
                    className="h-24 md:h-32 relative"
                    style={{
                      background: `linear-gradient(135deg, ${template.headerBgColor}, ${template.accentColor})`,
                    }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center p-2">
                      <span className="text-white text-sm md:text-lg font-bold text-center">{template.headerTitle}</span>
                    </div>
                    <span className="absolute bottom-2 left-2 bg-black/30 text-white text-xs px-2 py-1 rounded">
                      {PAPER_FORMATS[template.paperFormat]?.name || template.paperFormat}
                    </span>
                  </div>
                  <div className="p-3 md:p-4">
                    <h3 className="font-semibold text-base md:text-lg">{template.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {documentTypeLabels[template.documentType]}
                    </p>
                    <div className="flex gap-2 mt-3">
                      <div
                        className="w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: template.primaryColor }}
                      />
                      <div
                        className="w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: template.secondaryColor }}
                      />
                      <div
                        className="w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: template.headerBgColor }}
                      />
                    </div>
                    <div className="flex gap-2 mt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewTemplate(template)}
                        className="flex-1 text-xs md:text-sm"
                      >
                        <Eye className="w-3 h-3 md:w-4 md:h-4 mr-1" />
                        Aperçu
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyAdminTemplate(template)}
                        className="flex-1 text-xs md:text-sm"
                      >
                        <Copy className="w-3 h-3 md:w-4 md:h-4 mr-1" />
                        Utiliser
                      </Button>
                      {isAdmin && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setIsCreatingAdminTemplate(true);
                              handleOpenEditor(template);
                            }}
                          >
                            <Edit className="w-3 h-3 md:w-4 md:h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDelete(template.id, template.name, true)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="w-3 h-3 md:w-4 md:h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {adminTemplates.length === 0 && (
                <div className="col-span-full text-center py-16">
                  <Shield className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                  <p className="text-muted-foreground">Aucun modèle prêt à l’emploi disponible</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Pas le temps de créer un modèle ? Ces modèles sont fournis par FACELECT et se remplissent avec votre logo, cachet, signature et coordonnées.
                  </p>
                </div>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Template Editor Dialog */}
      <Dialog open={showEditor} onOpenChange={setShowEditor}>
        <DialogContent className={layoutMode === 'free' ? 'flex h-[95vh] w-[98vw] max-w-[98vw] flex-col overflow-hidden p-0' : 'max-w-7xl max-h-[95vh] overflow-hidden p-0'}>
          <DialogHeader className="shrink-0 p-4 md:p-6 pb-0">
            <DialogTitle className="text-lg md:text-xl">
              {editingTemplate ? 'Modifier le modèle' : 'Créer un modèle'}
            </DialogTitle>
          </DialogHeader>

          <div className="flex shrink-0 gap-2 px-4 pt-3 md:px-6">
            <Button type="button" size="sm" variant={layoutMode === 'automatic' ? 'default' : 'outline'} onClick={() => setLayoutMode('automatic')}><Layout className="mr-2 h-4 w-4" />Automatique</Button>
            <Button type="button" size="sm" variant={layoutMode === 'free' ? 'default' : 'outline'} onClick={() => {
              if (!canvasElements.length) setCanvasElements(createStarterFreeElements({ primaryColor, secondaryColor, headerTitle, paperFormat }));
              setLayoutMode('free');
            }}><Move className="mr-2 h-4 w-4" />Atelier libre</Button>
          </div>

          {layoutMode === 'free' && (
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 md:p-4 xl:overflow-hidden">
              <div className="grid shrink-0 grid-cols-2 gap-2 rounded-xl border bg-card p-3 md:grid-cols-5">
                <div className="col-span-2 md:col-span-1"><Label className="text-xs">Nom du modèle *</Label><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Mon modèle libre" /></div>
                <div><Label className="text-xs">Document</Label><Select value={documentType} onValueChange={(value) => { setDocumentType(value as DocumentType); setPaperFormat(value === 'recu' ? 'A6' : 'A4'); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(documentTypeLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
                <div><Label className="text-xs">Papier</Label><Select value={paperFormat} onValueChange={(value) => setPaperFormat(value as PaperFormat)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{availableFormats.map(([key, config]) => <SelectItem key={key} value={key}>{config.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label className="text-xs">Fond de page</Label><Input type="color" value={canvasBackground} onChange={(event) => setCanvasBackground(event.target.value)} className="h-10 p-1" /></div>
                <div className="flex items-end"><Button type="button" variant="outline" className="w-full" onClick={() => setPreviewTemplate(currentTemplatePreview)}><Eye className="mr-2 h-4 w-4" />Aperçu</Button></div>
              </div>
              <FreeTemplateEditor
                key={editingTemplate?.id || 'new-free-template'}
                elements={canvasElements}
                onChange={setCanvasElements}
                template={currentTemplatePreview}
                companyProfile={profile}
                invoice={{
                  documentType,
                  invoiceNumber: `${customNumberPrefix}${String(nextInvoiceNumber).padStart(6, '0')}`,
                  clientName: 'Client Exemple', clientTVA: 'TVA123456', paymentStatus: 'partial', currency: 'USD',
                  date: '2026-12-05', paymentMethod: 'Mobile Money', note: 'Merci pour votre confiance.', advanceAmount: 200,
                  items: [
                    { id: '1', designation: 'Service exemple', description: 'Description du service', priceHT: 1000, quantity: 1, sortOrder: 0 },
                    { id: '2', designation: 'Produit exemple', priceHT: 500, quantity: 2, sortOrder: 1 },
                  ],
                }}
                onImageUpload={async (file) => {
                  if (file.size > 2 * 1024 * 1024) { toast.error('L’image doit faire moins de 2 Mo'); return null; }
                  return new Promise<string | null>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.onerror = () => { toast.error('Impossible de lire cette image'); resolve(null); };
                    reader.readAsDataURL(file);
                  });
                }}
              />
              <div className="flex shrink-0 justify-end gap-2 border-t bg-background pt-3"><Button type="button" variant="outline" onClick={() => setShowEditor(false)}>Annuler</Button><Button type="button" className="btn-facelect" onClick={handleSave}>{editingTemplate ? 'Enregistrer la mise en page' : 'Créer le modèle'}</Button></div>
            </div>
          )}

          <div className={layoutMode === 'free' ? 'hidden' : 'grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 p-4 md:p-6 pt-2'}>
            {/* Form */}
            <div className="max-h-[60vh] lg:max-h-[75vh] overflow-auto pr-2">
              <Tabs defaultValue="general" className="w-full">
                <TabsList className="grid w-full grid-cols-4 mb-4">
                  <TabsTrigger value="general" className="text-xs md:text-sm">Général</TabsTrigger>
                  <TabsTrigger value="colors" className="text-xs md:text-sm">Couleurs</TabsTrigger>
                  <TabsTrigger value="layout" className="text-xs md:text-sm">Mise en page</TabsTrigger>
                  <TabsTrigger value="footer" className="text-xs md:text-sm">Pied de page</TabsTrigger>
                </TabsList>

                <TabsContent value="general" className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nom du modèle *</Label>
                      <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Mon modèle"
                        className="input-facelect"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Type de document</Label>
                      <Select
                        value={documentType}
                        onValueChange={(v) => {
                          setDocumentType(v as DocumentType);
                          // Reset to appropriate format
                          if (v === 'recu') setPaperFormat('A6');
                          else setPaperFormat('A4');
                        }}
                      >
                        <SelectTrigger className="input-facelect">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="facture">Facture</SelectItem>
                          <SelectItem value="proforma">Proforma</SelectItem>
                          <SelectItem value="recu">Reçu</SelectItem>
                          <SelectItem value="devis">Devis</SelectItem>
                          <SelectItem value="bon_commande">Bon de Commande</SelectItem>
                          <SelectItem value="bon_livraison">Bon de Livraison</SelectItem>
                          <SelectItem value="avoir">Avoir</SelectItem>
                          <SelectItem value="bon_retour">Bon de Retour</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Titre en-tête</Label>
                    <Input
                      value={headerTitle}
                      onChange={(e) => setHeaderTitle(e.target.value)}
                      placeholder="VOTRE ENTREPRISE"
                      className="input-facelect"
                    />
                  </div>

                  {/* Branding */}
                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-semibold flex items-center gap-2">
                      <Palette className="w-4 h-4" />
                      Identité visuelle
                    </h4>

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

                    {/* Stamp/Seal */}
                    <div className="space-y-2">
                      <Label>Cachet / Sceau</Label>
                      <input ref={stampInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFileUpload(e, 'stamp')} />
                      <Button variant="outline" className="w-full" onClick={() => stampInputRef.current?.click()} disabled={uploading}>
                        <Upload className="w-4 h-4 mr-2" />
                        {stampUrl ? 'Changer' : 'Télécharger'}
                      </Button>
                      {stampUrl && <img src={stampUrl} alt="Cachet" className="h-12 object-contain mt-2" />}
                    </div>
                    {stampUrl && (
                      <div className="space-y-2">
                        <Label>Taille cachet: {stampSize}px</Label>
                        <Slider value={[stampSize]} onValueChange={(v) => setStampSize(v[0])} min={40} max={160} step={8} />
                      </div>
                    )}
                  </div>

                  {/* Watermark */}
                  <div className="space-y-4 pt-4 border-t">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold flex items-center gap-2">
                        <Droplets className="w-4 h-4" />
                        Filigrane
                      </h4>
                      <Switch checked={watermarkEnabled} onCheckedChange={setWatermarkEnabled} />
                    </div>
                    {watermarkEnabled && (
                      <div className="space-y-3 animate-fade-in">
                        <div className="flex items-center justify-between">
                          <Label className="flex items-center gap-2"><Image className="w-4 h-4" /> Utiliser une image</Label>
                          <Switch checked={watermarkUseImage} onCheckedChange={setWatermarkUseImage} />
                        </div>
                        {watermarkUseImage ? (
                          <div className="space-y-2">
                            <Label>Image du filigrane (max 2 Mo)</Label>
                            <input ref={watermarkImageInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFileUpload(e, 'watermark')} />
                            <div className="flex gap-2">
                              <Button variant="outline" className="flex-1" onClick={() => watermarkImageInputRef.current?.click()} disabled={uploading}>
                                <Upload className="w-4 h-4 mr-2" />
                                {watermarkImageUrl ? 'Changer' : 'Téléverser'}
                              </Button>
                            </div>
                            <Input value={watermarkImageUrl} onChange={(e) => setWatermarkImageUrl(e.target.value)} placeholder="Ou coller une URL..." className="input-facelect text-xs" />
                            {watermarkImageUrl && <img src={watermarkImageUrl} alt="Filigrane" className="h-16 object-contain opacity-50" />}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <Label>Texte</Label>
                            <Input value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} placeholder="CONFIDENTIEL" className="input-facelect" />
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                          {!watermarkUseImage && (
                            <div className="space-y-2">
                              <Label>Couleur</Label>
                              <div className="flex gap-2">
                                <input type="color" value={watermarkColor} onChange={(e) => setWatermarkColor(e.target.value)} className="w-12 h-10 rounded cursor-pointer" />
                                <Input value={watermarkColor} onChange={(e) => setWatermarkColor(e.target.value)} className="input-facelect flex-1" />
                              </div>
                            </div>
                          )}
                          <div className="space-y-2">
                            <Label>Opacité: {watermarkOpacity}%</Label>
                            <Slider value={[watermarkOpacity]} onValueChange={(v) => setWatermarkOpacity(v[0])} min={5} max={50} step={5} />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Taille: {watermarkFontSize}px</Label>
                            <Slider value={[watermarkFontSize]} onValueChange={(v) => setWatermarkFontSize(v[0])} min={20} max={120} step={10} />
                          </div>
                          <div className="space-y-2">
                            <Label>Rotation: {watermarkRotation}°</Label>
                            <Slider value={[watermarkRotation]} onValueChange={(v) => setWatermarkRotation(v[0])} min={-90} max={90} step={15} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <Label>Répéter le filigrane</Label>
                          <Switch checked={watermarkRepeat} onCheckedChange={setWatermarkRepeat} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Numbering */}
                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-semibold">Numérotation</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Préfixe personnalisé</Label>
                        <Input value={customNumberPrefix} onChange={(e) => setCustomNumberPrefix(e.target.value)} placeholder="FAC-2026-" className="input-facelect" />
                      </div>
                      <div className="space-y-2">
                        <Label>Prochain numéro</Label>
                        <Input type="number" value={nextInvoiceNumber} onChange={(e) => setNextInvoiceNumber(Number(e.target.value))} min={1} className="input-facelect" />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="colors" className="space-y-4">
                  <h4 className="font-semibold text-sm text-muted-foreground">Couleurs de fond</h4>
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
                          className="input-facelect flex-1"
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
                          className="input-facelect flex-1"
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
                          className="input-facelect flex-1"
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
                          className="input-facelect flex-1"
                        />
                      </div>
                    </div>
                  </div>

                  <h4 className="font-semibold text-sm text-muted-foreground pt-4 border-t">Couleurs de texte</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Texte principal</Label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={textColor}
                          onChange={(e) => setTextColor(e.target.value)}
                          className="w-12 h-10 rounded cursor-pointer"
                        />
                        <Input
                          value={textColor}
                          onChange={(e) => setTextColor(e.target.value)}
                          className="input-facelect flex-1"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Texte en-tête</Label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={headerTextColor}
                          onChange={(e) => setHeaderTextColor(e.target.value)}
                          className="w-12 h-10 rounded cursor-pointer"
                        />
                        <Input
                          value={headerTextColor}
                          onChange={(e) => setHeaderTextColor(e.target.value)}
                          className="input-facelect flex-1"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>En-tête tableau</Label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={tableHeaderTextColor}
                          onChange={(e) => setTableHeaderTextColor(e.target.value)}
                          className="w-12 h-10 rounded cursor-pointer"
                        />
                        <Input
                          value={tableHeaderTextColor}
                          onChange={(e) => setTableHeaderTextColor(e.target.value)}
                          className="input-facelect flex-1"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Texte pied de page</Label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={footerTextColor}
                          onChange={(e) => setFooterTextColor(e.target.value)}
                          className="w-12 h-10 rounded cursor-pointer"
                        />
                        <Input
                          value={footerTextColor}
                          onChange={(e) => setFooterTextColor(e.target.value)}
                          className="input-facelect flex-1"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="layout" className="space-y-4">
                  {/* Paper Format */}
                  <div className="space-y-4">
                    <h4 className="font-semibold flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Format du papier
                    </h4>
                    <Select
                      value={paperFormat}
                      onValueChange={(v) => setPaperFormat(v as PaperFormat)}
                    >
                      <SelectTrigger className="input-facelect">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {availableFormats.map(([key, config]) => (
                          <SelectItem key={key} value={key}>
                            <div className="flex flex-col">
                              <span>{config.name} ({config.width} x {config.height} mm)</span>
                              <span className="text-xs text-muted-foreground">{config.description}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Font */}
                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-semibold flex items-center gap-2">
                      <Type className="w-4 h-4" />
                      Police de caractères
                    </h4>
                    <Select
                      value={fontFamily}
                      onValueChange={(v) => setFontFamily(v as FontFamily)}
                    >
                      <SelectTrigger className="input-facelect">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FONT_FAMILIES.map((font) => (
                          <SelectItem key={font.value} value={font.value}>
                            <span style={{ fontFamily: font.value }}>{font.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Margins */}
                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-semibold flex items-center gap-2">
                      <Layout className="w-4 h-4" />
                      Marges (mm)
                    </h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Haut: {marginTop}mm</Label>
                        <Slider
                          value={[marginTop]}
                          onValueChange={(v) => setMarginTop(v[0])}
                          min={5}
                          max={50}
                          step={5}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Bas: {marginBottom}mm</Label>
                        <Slider
                          value={[marginBottom]}
                          onValueChange={(v) => setMarginBottom(v[0])}
                          min={5}
                          max={50}
                          step={5}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Gauche: {marginLeft}mm</Label>
                        <Slider
                          value={[marginLeft]}
                          onValueChange={(v) => setMarginLeft(v[0])}
                          min={5}
                          max={50}
                          step={5}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Droite: {marginRight}mm</Label>
                        <Slider
                          value={[marginRight]}
                          onValueChange={(v) => setMarginRight(v[0])}
                          min={5}
                          max={50}
                          step={5}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Heights */}
                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-semibold">Hauteurs des zones</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Hauteur en-tête: {headerHeight}px</Label>
                        <Slider
                          value={[headerHeight]}
                          onValueChange={(v) => setHeaderHeight(v[0])}
                          min={40}
                          max={150}
                          step={10}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Hauteur pied de page: {footerHeight}px</Label>
                        <Slider
                          value={[footerHeight]}
                          onValueChange={(v) => setFooterHeight(v[0])}
                          min={30}
                          max={100}
                          step={10}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Options */}
                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-semibold">Options visuelles</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label>Afficher les courbes décoratives</Label>
                        <Switch checked={showCurves} onCheckedChange={setShowCurves} />
                      </div>
                      {showCurves && (
                        <div className="space-y-2">
                          <Label>Style des courbes</Label>
                          <Select value={curveStyle} onValueChange={(v) => setCurveStyle(v as CurveStyle)}>
                            <SelectTrigger className="input-facelect">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CURVE_STYLES.map((s) => (
                                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <Label>Afficher le pied de page</Label>
                        <Switch checked={showFooter} onCheckedChange={setShowFooter} />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label>Modèle par défaut pour ce type</Label>
                        <Switch checked={isDefault} onCheckedChange={setIsDefault} />
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2"><MoveHorizontal className="w-4 h-4" /> Position signature/cachet</Label>
                        <Select value={signaturePosition} onValueChange={(v) => setSignaturePosition(v as ElementPosition)}>
                          <SelectTrigger className="input-facelect">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="left">Gauche</SelectItem>
                            <SelectItem value="center">Centre</SelectItem>
                            <SelectItem value="right">Droite</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      {/* Signature/Stamp overlap */}
                      <div className="space-y-3 pt-3 border-t">
                        <div className="flex items-center justify-between">
                          <Label className="flex items-center gap-2"><Layers className="w-4 h-4" /> Chevaucher signature/cachet</Label>
                          <Switch checked={signatureStampOverlap} onCheckedChange={setSignatureStampOverlap} />
                        </div>
                        {signatureStampOverlap && (
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs">Décalage X: {signatureStampOffsetX}px</Label>
                              <Slider value={[signatureStampOffsetX]} onValueChange={(v) => setSignatureStampOffsetX(v[0])} min={-100} max={100} step={5} />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Décalage Y: {signatureStampOffsetY}px</Label>
                              <Slider value={[signatureStampOffsetY]} onValueChange={(v) => setSignatureStampOffsetY(v[0])} min={-100} max={100} step={5} />
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Header layout */}
                      <div className="space-y-2 pt-3 border-t">
                        <Label className="flex items-center gap-2"><Layout className="w-4 h-4" /> Disposition de l'en-tête</Label>
                        <Select value={headerLayout} onValueChange={(v) => setHeaderLayout(v as HeaderLayout)}>
                          <SelectTrigger className="input-facelect">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {HEADER_LAYOUTS.map((l) => (
                              <SelectItem key={l.value} value={l.value}>
                                <div className="flex flex-col">
                                  <span>{l.label}</span>
                                  <span className="text-xs text-muted-foreground">{l.description}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="footer" className="space-y-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label>Afficher le pied de page</Label>
                      <Switch checked={showFooter} onCheckedChange={(v) => {
                        setShowFooter(v);
                        if (!v) setFooterInfoPlacement('header');
                      }} />
                    </div>

                    <div className="space-y-2">
                      <Label>Placement des informations</Label>
                      <Select value={footerInfoPlacement} onValueChange={(v) => setFooterInfoPlacement(v as FooterInfoPlacement)}>
                        <SelectTrigger className="input-facelect">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="footer">Dans le pied de page</SelectItem>
                          <SelectItem value="header">Dans l'en-tête</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Choisissez où afficher l'adresse, le téléphone et l'email
                      </p>
                    </div>

                    {showFooter && (
                      <div className="space-y-2">
                        <Label>Alignement du pied de page</Label>
                        <Select value={footerAlignment} onValueChange={(v) => setFooterAlignment(v as FooterAlignment)}>
                          <SelectTrigger className="input-facelect">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {FOOTER_ALIGNMENTS.map((a) => (
                              <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label>Site web</Label>
                      <Input
                        value={footerWebsite}
                        onChange={(e) => setFooterWebsite(e.target.value)}
                        className="input-facelect"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Téléphone</Label>
                      <Input
                        value={footerPhone}
                        onChange={(e) => setFooterPhone(e.target.value)}
                        className="input-facelect"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input
                        value={footerEmail}
                        onChange={(e) => setFooterEmail(e.target.value)}
                        className="input-facelect"
                      />
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              <div className="flex gap-3 pt-4 mt-4 border-t">
                <Button variant="outline" onClick={() => setShowEditor(false)} className="flex-1">
                  Annuler
                </Button>
                <Button onClick={handleSave} className="flex-1 btn-facelect">
                  {editingTemplate ? 'Mettre à jour' : 'Créer'}
                </Button>
              </div>
            </div>

            {/* Preview */}
            <div className="hidden lg:block bg-muted/50 rounded-xl p-4 overflow-auto max-h-[75vh]">
              <p className="text-sm text-muted-foreground mb-4 text-center">Aperçu en temps réel</p>
              <div className="flex justify-center">
                <div 
                  className="transform origin-top"
                  style={{ 
                    transform: `scale(${Math.min(0.5, 400 / PAPER_FORMATS[paperFormat].width)})` 
                  }}
                >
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
                    companyProfile={profile}
                  />
                </div>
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
            <div className="flex justify-center">
              <div 
                className="transform origin-top"
                style={{ 
                  transform: `scale(${Math.min(0.65, 500 / PAPER_FORMATS[previewTemplate.paperFormat].width)})` 
                }}
              >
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
                  companyProfile={profile}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
