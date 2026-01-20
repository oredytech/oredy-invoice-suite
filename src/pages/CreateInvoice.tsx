import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { toast } from 'sonner';
import { InvoiceForm } from '@/components/invoice/InvoiceForm';
import { InvoicePreview } from '@/components/invoice/InvoicePreview';
import { ShareActions } from '@/components/invoice/ShareActions';
import { useInvoices } from '@/hooks/useInvoices';
import { Invoice } from '@/types/invoice';
import { Button } from '@/components/ui/button';
import { Save, Eye } from 'lucide-react';

const CreateInvoice = () => {
  const navigate = useNavigate();
  const { addInvoice, getNextInvoiceNumber } = useInvoices();
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [invoiceData, setInvoiceData] = useState<Partial<Invoice>>({
    documentType: 'facture',
    currency: 'USD',
    items: [],
    invoiceNumber: getNextInvoiceNumber(),
  });
  const [showPreview, setShowPreview] = useState(false);

  const handleUpdate = (data: Partial<Invoice>) => {
    setInvoiceData(prev => ({ ...prev, ...data }));
  };

  const handleSave = () => {
    if (!invoiceData.clientName) {
      toast.error('Veuillez entrer le nom du client');
      return;
    }
    
    if (!invoiceData.items || invoiceData.items.length === 0) {
      toast.error('Veuillez ajouter au moins une désignation');
      return;
    }

    const total = invoiceData.items.reduce((sum, item) => sum + (item.priceHT || 0), 0);
    
    addInvoice({
      ...invoiceData,
      total,
    } as Omit<Invoice, 'id' | 'invoiceNumber' | 'createdAt'>);

    toast.success('Document enregistré avec succès!');
    navigate('/history');
  };

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;

    try {
      toast.loading('Génération du PDF...');
      
      const canvas = await html2canvas(invoiceRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgWidth = 210; // A4 width in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgData = canvas.toDataURL('image/png');
      
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      pdf.save(`${invoiceData.documentType}_${invoiceData.invoiceNumber}_${invoiceData.clientName || 'client'}.pdf`);
      
      toast.dismiss();
      toast.success('PDF téléchargé avec succès!');
    } catch (error) {
      toast.dismiss();
      toast.error('Erreur lors de la génération du PDF');
      console.error(error);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Créer un document</h1>
          <p className="text-muted-foreground mt-1">
            Remplissez les informations pour générer votre document
          </p>
        </div>
        <div className="flex gap-3">
          <Button 
            variant="outline" 
            onClick={() => setShowPreview(!showPreview)}
            className="gap-2"
          >
            <Eye className="w-4 h-4" />
            {showPreview ? 'Masquer aperçu' : 'Voir aperçu'}
          </Button>
          <Button onClick={handleSave} className="btn-oredy gap-2">
            <Save className="w-4 h-4" />
            Enregistrer
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Form */}
        <div className="bg-card rounded-xl border shadow-sm p-6">
          <InvoiceForm 
            onUpdate={handleUpdate} 
            invoiceNumber={invoiceData.invoiceNumber || getNextInvoiceNumber()} 
          />
        </div>

        {/* Preview & Actions */}
        <div className="space-y-6">
          {/* Actions Panel */}
          <div className="bg-card rounded-xl border shadow-sm p-6">
            <ShareActions
              onDownloadPDF={handleDownloadPDF}
              clientName={invoiceData.clientName || 'Client'}
              invoiceNumber={invoiceData.invoiceNumber || '000027'}
              total={invoiceData.total || 0}
              currency={invoiceData.currency || 'USD'}
            />
          </div>

          {/* Preview */}
          {showPreview && (
            <div className="bg-muted/50 rounded-xl p-4 overflow-auto max-h-[800px]">
              <p className="text-sm text-muted-foreground mb-4 text-center">Aperçu du document</p>
              <div className="transform scale-[0.6] origin-top">
                <InvoicePreview ref={invoiceRef} invoice={invoiceData} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hidden full-size preview for PDF generation */}
      <div className="fixed left-[-9999px] top-0">
        <InvoicePreview ref={invoiceRef} invoice={invoiceData} />
      </div>
    </div>
  );
};

export default CreateInvoice;
