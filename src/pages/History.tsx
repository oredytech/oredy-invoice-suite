import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Filter, Eye, Trash2, Download, Edit, Share2, FileCheck, ArrowRightLeft, MoreVertical } from 'lucide-react';
import { toast } from 'sonner';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineTemplates } from '@/hooks/useOfflineTemplates';
import { summarizeLegalSnapshot } from '@/lib/legalInfo';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { Invoice, DOCUMENT_TYPE_LABELS, DocumentType, PAPER_FORMATS } from '@/types/invoice';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import InvoicePreview from '@/components/invoice/InvoicePreview';
import ShareDialog from '@/components/invoice/ShareDialog';
import { savePDFLocally, getLocalFSSettings } from '@/lib/localFileSystem';

export default function History() {
  const navigate = useNavigate();
  const { invoices, loading, deleteInvoice, convertProformaToInvoice } = useOfflineInvoices();
  const { templates, getDefaultTemplate } = useOfflineTemplates();
  const { profile: companyProfile } = useOfflineProfile();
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
    // Always pull the LATEST template from state so model edits propagate to old invoices
    if (invoice.templateId) {
      const tpl = templates.find((t) => t.id === invoice.templateId);
      if (tpl) return tpl;
    }
    // Fallback: user's default template (matches document type when possible)
    const defaultForType = templates.find(
      (t) => t.documentType === invoice.documentType && t.isDefault
    );
    if (defaultForType) return defaultForType;
    return getDefaultTemplate ? getDefaultTemplate(invoice.documentType) : (templates[0] || null);
  };

  const handleDownloadPDF = async (invoice: Invoice) => {
    setSelectedInvoice(invoice);

    // Wait for the dialog to render
    setTimeout(async () => {
      if (!invoiceRef.current) return;
      toast.loading('Génération du PDF...');
      try {
        const tpl = getTemplateForInvoice(invoice);
        const paperFormat = (tpl?.paperFormat as keyof typeof PAPER_FORMATS) || 'A4';
        const paper = PAPER_FORMATS[paperFormat];
        const mmToPx = 3.78;
        const renderWidth = Math.round(paper.width * mmToPx);

        const el = invoiceRef.current;
        el.style.width = `${renderWidth}px`;
        const canvas = await html2canvas(el, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          width: renderWidth,
          windowWidth: renderWidth,
        });
        const pdf = new jsPDF({
          orientation: paper.height >= paper.width ? 'portrait' : 'landscape',
          unit: 'mm',
          format: [paper.width, paper.height],
        });
        const pdfWidth = paper.width;
        const pdfHeight = paper.height;
        const imgHeight = (canvas.height * pdfWidth) / canvas.width;
        if (imgHeight <= pdfHeight) {
          pdf.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, pdfWidth, imgHeight);
        } else {
          const totalPages = Math.ceil(imgHeight / pdfHeight);
          const sliceHeight = Math.floor(canvas.height / totalPages);
          for (let i = 0; i < totalPages; i++) {
            if (i > 0) pdf.addPage();
            const pageCanvas = document.createElement('canvas');
            pageCanvas.width = canvas.width;
            pageCanvas.height = Math.min(sliceHeight, canvas.height - i * sliceHeight);
            const ctx = pageCanvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
              ctx.drawImage(canvas, 0, i * sliceHeight, canvas.width, pageCanvas.height, 0, 0, pageCanvas.width, pageCanvas.height);
            }
            const pageImgHeight = (pageCanvas.height * pdfWidth) / pageCanvas.width;
            pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, pdfWidth, pageImgHeight);
          }
        }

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
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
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
                      <td className="py-4 px-6 font-semibold">{inv.total.toLocaleString()} {inv.currency}</td>
                      <td className="py-4 px-6">
                        <span className={`status-badge ${inv.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`}>
                          {inv.paymentStatus === 'paid' ? 'Payé' : inv.paymentStatus === 'partial' ? `Partiel · reste ${Math.max(0, inv.total - (inv.advanceAmount || 0)).toLocaleString()}` : 'À payer'}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-muted-foreground">{new Date(inv.createdAt).toLocaleDateString('fr-FR')}</td>
                      <td className="py-4 px-6">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => setSelectedInvoice(inv)} className="text-primary"><Eye className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => setShareInvoice(inv)}><Share2 className="w-4 h-4" /></Button>
                          {inv.documentType === 'proforma' && (
                            <Button variant="ghost" size="icon" onClick={() => setConvertingInvoice(inv)} className="text-emerald-600"><ArrowRightLeft className="w-4 h-4" /></Button>
                          )}
                          <Button variant="ghost" size="icon" onClick={() => navigate(`/edit/${inv.id}`)} className="text-orange-500"><Edit className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDownloadPDF(inv)} className="text-green-600"><Download className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(inv.id, inv.invoiceNumber)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards with dropdown actions */}
            <div className="md:hidden divide-y divide-border">
              {filtered.map((inv) => (
                <div key={inv.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-sm">{inv.clientName}</p>
                      <p className="text-xs text-muted-foreground font-mono">{inv.invoiceNumber}</p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSelectedInvoice(inv)}>
                          <Eye className="w-4 h-4 mr-2" /> Aperçu
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setShareInvoice(inv)}>
                          <Share2 className="w-4 h-4 mr-2" /> Partager
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDownloadPDF(inv)}>
                          <Download className="w-4 h-4 mr-2" /> Télécharger
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/edit/${inv.id}`)}>
                          <Edit className="w-4 h-4 mr-2" /> Modifier
                        </DropdownMenuItem>
                        {inv.documentType === 'proforma' && (
                          <DropdownMenuItem onClick={() => setConvertingInvoice(inv)}>
                            <ArrowRightLeft className="w-4 h-4 mr-2" /> Convertir
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => handleDelete(inv.id, inv.invoiceNumber)} className="text-destructive">
                          <Trash2 className="w-4 h-4 mr-2" /> Supprimer
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full text-xs">
                      {DOCUMENT_TYPE_LABELS[inv.documentType as DocumentType]?.fr || inv.documentType}
                    </span>
                    <span className="font-semibold">{inv.total.toLocaleString()} {inv.currency}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{new Date(inv.createdAt).toLocaleDateString('fr-FR')}</span>
                    <span className={`status-badge ${inv.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`}>
                      {inv.paymentStatus === 'paid' ? 'Payé' : inv.paymentStatus === 'partial' ? `Partiel · reste ${Math.max(0, inv.total - (inv.advanceAmount || 0)).toLocaleString()}` : 'À payer'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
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
              {(selectedInvoice as any).legalSnapshot && (
                <p className="text-xs text-muted-foreground mb-2">
                  Informations légales utilisées : version du{' '}
                  {new Date(
                    (selectedInvoice as any).legalSnapshot.savedAt || selectedInvoice.createdAt
                  ).toLocaleString('fr-FR')}{' '}
                  — {summarizeLegalSnapshot((selectedInvoice as any).legalSnapshot)}
                </p>
              )}

              <div className="transform scale-[0.65] origin-top" ref={invoiceRef}>
                <InvoicePreview
                  invoice={selectedInvoice}
                  template={getTemplateForInvoice(selectedInvoice)}
                  companyProfile={companyProfile}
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
