import { useState } from 'react';
import { Download, ZoomIn, ZoomOut, RotateCcw, Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import InvoicePreview from './InvoicePreview';
import { Invoice, DocumentTemplate, Language } from '@/types/invoice';

interface PreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Partial<Invoice>;
  template?: DocumentTemplate | null;
  onDownload?: () => void;
  companyProfile?: {
    companyName?: string | null;
    companyAddress?: string | null;
    companyCity?: string | null;
    companyCountry?: string | null;
    companyPostalCode?: string | null;
    companyPhone?: string | null;
    companyEmail?: string | null;
    companyWebsite?: string | null;
    legalForm?: string | null;
    rccm?: string | null;
    idNat?: string | null;
    taxNumber?: string | null;
    vatNumber?: string | null;
    shareCapital?: string | null;
    bankDetails?: string | null;
    legalMentions?: string | null;
    legalFieldsConfig?: any | null;
  } | null;
}

export function PreviewDialog({
  open,
  onOpenChange,
  invoice,
  template,
  onDownload,
  companyProfile,
}: PreviewDialogProps) {
  const [zoom, setZoom] = useState(0.6);
  const [language, setLanguage] = useState<Language>('fr');

  const zoomIn = () => setZoom((z) => Math.min(z + 0.1, 1.5));
  const zoomOut = () => setZoom((z) => Math.max(z - 0.1, 0.2));
  const resetZoom = () => setZoom(0.6);

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setZoom(0.6); }}>
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-hidden p-0">
        <DialogHeader className="p-4 md:p-6 pb-2 flex flex-row items-center justify-between">
          <DialogTitle className="text-lg md:text-xl">
            Aperçu du document
          </DialogTitle>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-muted rounded-lg px-1">
              <Languages className="w-3.5 h-3.5 text-muted-foreground ml-1" />
              <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
                <SelectTrigger className="h-8 border-0 bg-transparent text-xs gap-1 px-2 focus:ring-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fr">Français</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="es">Español</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={zoomOut}>
                <ZoomOut className="w-4 h-4" />
              </Button>
              <span className="text-xs font-mono min-w-[3rem] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={zoomIn}>
                <ZoomIn className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={resetZoom}>
                <RotateCcw className="w-3 h-3" />
              </Button>
            </div>
            {onDownload && (
              <Button onClick={onDownload} className="btn-oredy gap-2" size="sm">
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Télécharger PDF</span>
              </Button>
            )}
          </div>
        </DialogHeader>
        
        <div className="overflow-auto max-h-[80vh] p-4 md:p-6 pt-0 bg-muted/50">
          <div className="flex justify-center">
            <div className="origin-top transition-transform duration-200" style={{ transform: `scale(${zoom})` }}>
              <InvoicePreview invoice={invoice} template={template} companyProfile={companyProfile} language={language} />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
