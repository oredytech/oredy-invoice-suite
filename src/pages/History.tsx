import { useState } from 'react';
import { Search, Filter, Eye, Download, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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
import { useInvoices } from '@/hooks/useInvoices';
import { InvoicePreview } from '@/components/invoice/InvoicePreview';
import { toast } from 'sonner';

const History = () => {
  const { invoices, deleteInvoice } = useInvoices();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);

  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = 
      invoice.clientName.toLowerCase().includes(search.toLowerCase()) ||
      invoice.invoiceNumber.includes(search);
    
    const matchesType = typeFilter === 'all' || invoice.documentType === typeFilter;
    
    return matchesSearch && matchesType;
  }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleDelete = (id: string, invoiceNumber: string) => {
    if (confirm(`Êtes-vous sûr de vouloir supprimer le document N° ${invoiceNumber} ?`)) {
      deleteInvoice(id);
      toast.success('Document supprimé');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Historique</h1>
        <p className="text-muted-foreground mt-1">
          Consultez et gérez tous vos documents
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par client ou numéro..."
            className="pl-10 input-oredy"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full md:w-48 input-oredy">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Type de document" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            <SelectItem value="facture">Factures</SelectItem>
            <SelectItem value="proforma">Proforma</SelectItem>
            <SelectItem value="recu">Reçus</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        {filteredInvoices.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-foreground">N° Document</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-foreground">Client</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-foreground">Type</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-foreground">Montant</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-foreground">Statut</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-foreground">Date</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((invoice, index) => (
                  <tr 
                    key={invoice.id} 
                    className="border-t border-border hover:bg-muted/30 transition-colors animate-fade-in"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <td className="py-4 px-6 font-mono font-medium">{invoice.invoiceNumber}</td>
                    <td className="py-4 px-6">
                      <div>
                        <p className="font-medium">{invoice.clientName}</p>
                        {invoice.clientWebsite && (
                          <p className="text-xs text-muted-foreground">{invoice.clientWebsite}</p>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="capitalize bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                        {invoice.documentType}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-semibold">
                      {invoice.total.toLocaleString()} {invoice.currency}
                    </td>
                    <td className="py-4 px-6">
                      <span className={`status-badge ${invoice.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`}>
                        {invoice.paymentStatus === 'paid' ? 'Payé' : 'À payer'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-muted-foreground">
                      {new Date(invoice.createdAt).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => setSelectedInvoice(invoice)}
                          className="text-primary hover:bg-primary/10"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleDelete(invoice.id, invoice.invoiceNumber)}
                          className="text-destructive hover:bg-destructive/10"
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
              {search || typeFilter !== 'all' 
                ? 'Aucun document trouvé avec ces critères' 
                : 'Aucun document dans l\'historique'}
            </p>
          </div>
        )}
      </div>

      {/* Preview Dialog */}
      <Dialog open={!!selectedInvoice} onOpenChange={() => setSelectedInvoice(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              Aperçu - {selectedInvoice?.documentType?.toUpperCase()} N° {selectedInvoice?.invoiceNumber}
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4">
            {selectedInvoice && (
              <div className="transform scale-[0.7] origin-top">
                <InvoicePreview invoice={selectedInvoice} />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default History;
