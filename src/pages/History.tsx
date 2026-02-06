import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Filter, Eye, Trash2, Download, Edit, Share2, FileCheck, ArrowRightLeft } from 'lucide-react';
import { toast } from 'sonner';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineTemplates } from '@/hooks/useOfflineTemplates';
import { Invoice, DOCUMENT_TYPE_LABELS, DocumentType } from '@/types/invoice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import InvoicePreview from '@/components/invoice/InvoicePreview';
import ShareDialog from '@/components/invoice/ShareDialog';
import { savePDFLocally, getLocalFSSettings } from '@/lib/localFileSystem';

export default function History() {
  const navigate = useNavigate();
  const { invoices, loading, deleteInvoice, convertProformaToInvoice } = useOfflineInvoices();
  const { templates } = useOfflineTemplates();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [shareInvoice, setShareInvoice] = useState<Invoice | null>(null);
  const [convertingInvoice, setConvertingInvoice] = useState<Invoice | null>(null);
  const invoiceRef = useRef<HTMLDivElement>(null);

  const filtered = invoices
    .filter((inv) => {
      const matchesSearch =
        inv.clientName.toLowerCase().includes(search.toLowerCase()) ||
        inv.invoiceNumber.includes(search);
      const matchesType = typeFilter === 'all' || inv.documentType === typeFilter;
      return matchesSearch && matchesType;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleDelete = async (id: string, num: string) => {
    if (confirm(`Supprimer le document N° ${num} ?`)) {
      await deleteInvoice(id);
      toast.success('Document supprimé');
    }
  };

  const getTemplateForInvoice = (invoice: Invoice) => {
    if (invoice.templateId) {
      return templates.find((t) => t.id === invoice.templateId) || null;
    }
    return null;
  };

  const handleDownloadPDF = async (invoice: Invoice) => {
    setSelectedInvoice(invoice);

    // Wait for the dialog to render
    setTimeout(async () => {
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

        // Save locally if enabled
        const localSettings = await getLocalFSSettings();
        if (localSettings.enabled) {
          const pdfBlob = pdf.output('blob');
          const fileName = `${invoice.documentType}_${invoice.invoiceNumber}_${invoice.clientName}.pdf`;
          await savePDFLocally(pdfBlob, fileName, invoice.id);
        }

        pdf.save(`${invoice.documentType}_${invoice.invoiceNumber}_${invoice.clientName}.pdf`);
        toast.dismiss();
        toast.success('PDF téléchargé!');
      } catch (e) {
        toast.dismiss();
        toast.error('Erreur lors de la génération');
      }
    }, 100);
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
      <div>
        <h1 className="text-3xl font-bold text-foreground">Historique</h1>
        <p className="text-muted-foreground mt-1">Consultez et gérez tous vos documents</p>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher..."
            className="pl-10 input-oredy"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full md:w-48 input-oredy">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            <SelectItem value="facture">Factures</SelectItem>
            <SelectItem value="proforma">Proforma</SelectItem>
            <SelectItem value="recu">Reçus</SelectItem>
            <SelectItem value="devis">Devis</SelectItem>
            <SelectItem value="bon_commande">Bons de Commande</SelectItem>
            <SelectItem value="bon_livraison">Bons de Livraison</SelectItem>
            <SelectItem value="avoir">Avoirs</SelectItem>
            <SelectItem value="bon_retour">Bons de Retour</SelectItem>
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
                    <td className="py-4 px-6">
                      <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-sm">
                        {DOCUMENT_TYPE_LABELS[inv.documentType as DocumentType]?.fr || inv.documentType}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-semibold">
                      {inv.total.toLocaleString()} {inv.currency}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`status-badge ${
                          inv.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'
                        }`}
                      >
                        {inv.paymentStatus === 'paid' ? 'Payé' : 'À payer'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-muted-foreground">
                      {new Date(inv.createdAt).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex justify-end gap-1 sm:gap-2 flex-wrap">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedInvoice(inv)}
                          className="text-primary"
                          title="Aperçu"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setShareInvoice(inv)}
                          className="text-facelect-blue"
                          title="Partager"
                        >
                          <Share2 className="w-4 h-4" />
                        </Button>
                        {inv.documentType === 'proforma' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setConvertingInvoice(inv)}
                            className="text-emerald-600"
                            title="Convertir en facture"
                          >
                            <ArrowRightLeft className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => navigate(`/edit/${inv.id}`)}
                          className="text-orange-500"
                          title="Modifier"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDownloadPDF(inv)}
                          className="text-green-600"
                          title="Télécharger"
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(inv.id, inv.invoiceNumber)}
                          className="text-destructive"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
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
            <p className="text-muted-foreground">
              {search || typeFilter !== 'all' ? 'Aucun résultat' : 'Aucun document'}
            </p>
          </div>
        )}
      </div>

      <Dialog open={!!selectedInvoice} onOpenChange={() => setSelectedInvoice(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              Aperçu - {selectedInvoice?.documentType?.toUpperCase()} N°{' '}
              {selectedInvoice?.invoiceNumber}
            </DialogTitle>
          </DialogHeader>
          {selectedInvoice && (
            <>
              <div className="flex justify-end mb-4">
                <Button
                  onClick={() => handleDownloadPDF(selectedInvoice)}
                  className="btn-oredy gap-2"
                >
                  <Download className="w-4 h-4" />
                  Télécharger PDF
                </Button>
              </div>
              <div className="transform scale-[0.65] origin-top" ref={invoiceRef}>
                <InvoicePreview
                  invoice={selectedInvoice}
                  template={getTemplateForInvoice(selectedInvoice)}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Share Dialog */}
      <ShareDialog
        open={!!shareInvoice}
        onOpenChange={(open) => !open && setShareInvoice(null)}
        invoice={shareInvoice || {}}
        template={shareInvoice ? getTemplateForInvoice(shareInvoice) : null}
      />

      {/* Convert Proforma Dialog */}
      <AlertDialog open={!!convertingInvoice} onOpenChange={(open) => !open && setConvertingInvoice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-emerald-600" />
              Convertir en Facture
            </AlertDialogTitle>
            <AlertDialogDescription>
              Confirmez-vous que le client <strong>{convertingInvoice?.clientName}</strong> a payé le montant de{' '}
              <strong>{convertingInvoice?.total.toLocaleString()} {convertingInvoice?.currency}</strong>?
              <br /><br />
              Cette action va :
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Convertir la proforma N° {convertingInvoice?.invoiceNumber} en facture</li>
                <li>Marquer le document comme payé</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (convertingInvoice) {
                  await convertProformaToInvoice(convertingInvoice.id);
                  setConvertingInvoice(null);
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              <FileCheck className="w-4 h-4 mr-2" />
              Confirmer le paiement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
