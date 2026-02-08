import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import InvoicePreview from './InvoicePreview';
import { Invoice, DocumentTemplate } from '@/types/invoice';

interface PreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Partial<Invoice>;
  template?: DocumentTemplate | null;
  onDownload?: () => void;
}

export function PreviewDialog({
  open,
  onOpenChange,
  invoice,
  template,
  onDownload,
}: PreviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-hidden p-0">
        <DialogHeader className="p-4 md:p-6 pb-2 flex flex-row items-center justify-between">
          <DialogTitle className="text-lg md:text-xl">
            Aperçu du document
          </DialogTitle>
          {onDownload && (
            <Button onClick={onDownload} className="btn-oredy gap-2" size="sm">
              <Download className="w-4 h-4" />
              Télécharger PDF
            </Button>
          )}
        </DialogHeader>
        
        <div className="overflow-auto max-h-[80vh] p-4 md:p-6 pt-0 bg-muted/50">
          <div className="flex justify-center">
            <div className="transform scale-[0.6] md:scale-75 origin-top">
              <InvoicePreview invoice={invoice} template={template} />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
