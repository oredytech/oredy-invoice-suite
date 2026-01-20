import { forwardRef } from 'react';
import { Invoice } from '@/types/invoice';
import oredyLogo from '@/assets/oredy-logo.png';
import ceoSignature from '@/assets/ceo-signature.png';

interface InvoicePreviewProps {
  invoice: Partial<Invoice>;
}

const documentTypeLabels = {
  facture: 'FACTURE',
  proforma: 'FACTURE PROFORMA',
  recu: 'REÇU',
};

export const InvoicePreview = forwardRef<HTMLDivElement, InvoicePreviewProps>(
  ({ invoice }, ref) => {
    const items = invoice.items || [];
    const total = items.reduce((sum, item) => sum + (item.priceHT || 0), 0);
    const formattedDate = invoice.date 
      ? new Date(invoice.date).toLocaleDateString('fr-FR', { 
          day: 'numeric', 
          month: 'long', 
          year: 'numeric' 
        }).toUpperCase()
      : new Date().toLocaleDateString('fr-FR', { 
          day: 'numeric', 
          month: 'long', 
          year: 'numeric' 
        }).toUpperCase();

    return (
      <div 
        ref={ref} 
        className="bg-white w-full max-w-[210mm] mx-auto shadow-2xl invoice-shadow"
        style={{ 
          fontFamily: 'Inter, sans-serif',
          minHeight: '297mm',
        }}
      >
        {/* Header with dark blue gradient */}
        <div className="invoice-gradient-header relative overflow-hidden">
          {/* Decorative curves */}
          <div className="absolute -left-20 -top-20 w-40 h-40 bg-white/5 rounded-full" />
          <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-white/5 rounded-full" />
          
          <div className="relative px-8 py-6">
            <div className="flex items-center gap-4">
              <div className="bg-white p-2 rounded-lg">
                <img src={oredyLogo} alt="Oredy Technologies" className="w-16 h-16 object-contain" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white tracking-wide">OREDY TECHNOLOGIES</h1>
                <p className="text-primary/80 text-sm mt-1">www.oredytech.com</p>
              </div>
            </div>
          </div>
          
          {/* Decorative wave */}
          <svg className="absolute bottom-0 left-0 w-full" height="20" viewBox="0 0 1440 20" preserveAspectRatio="none">
            <path 
              d="M0,20 C480,0 960,20 1440,10 L1440,20 L0,20 Z" 
              fill="white"
            />
          </svg>
        </div>

        {/* Document Title Section */}
        <div className="px-8 pt-8 pb-4 relative">
          {/* Decorative curve left */}
          <div className="absolute left-0 top-0 w-48 h-64 overflow-hidden pointer-events-none opacity-30">
            <svg viewBox="0 0 200 300" className="w-full h-full">
              <ellipse 
                cx="-20" 
                cy="150" 
                rx="120" 
                ry="200" 
                fill="none" 
                stroke="hsl(199 89% 48%)" 
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-5xl font-black text-primary tracking-tight">
                {documentTypeLabels[invoice.documentType || 'facture']}
              </h2>
              <p className="text-lg text-muted-foreground mt-1">
                No. {invoice.invoiceNumber || '000027'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Date:</p>
              <p className="font-semibold">{formattedDate}</p>
            </div>
          </div>
        </div>

        {/* Client & Payment Info */}
        <div className="px-8 py-6 grid grid-cols-2 gap-8">
          <div>
            <p className="text-sm text-muted-foreground mb-2">Client facturé:</p>
            <p className="font-bold text-lg text-foreground">{invoice.clientName || '-'}</p>
            {invoice.clientWebsite && (
              <p className="text-muted-foreground">{invoice.clientWebsite}</p>
            )}
            <p className="text-muted-foreground">No TVA : {invoice.clientTVA || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground mb-2">Détails du paiement :</p>
            <p className="font-medium">
              Payée : {invoice.paymentStatus === 'paid' ? 'Payé' : 'À Payer'}
            </p>
            <p className="font-medium">
              A payer : {total} {invoice.currency || 'USD'}
            </p>
          </div>
        </div>

        {/* Items Table */}
        <div className="px-8 py-4">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-oredy-accent text-white">
                <th className="py-3 px-4 text-left font-semibold rounded-tl-lg">Désignation</th>
                <th className="py-3 px-4 text-right font-semibold rounded-tr-lg w-32">Prix ht</th>
              </tr>
            </thead>
            <tbody>
              {items.length > 0 ? (
                items.map((item, index) => (
                  <tr key={item.id || index} className="border-b border-border">
                    <td className="py-4 px-4 text-foreground">{item.designation}</td>
                    <td className="py-4 px-4 text-right font-medium">{item.priceHT}</td>
                  </tr>
                ))
              ) : (
                <tr className="border-b border-border">
                  <td className="py-4 px-4 text-muted-foreground italic" colSpan={2}>
                    Aucune désignation ajoutée
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-oredy-accent text-white">
                <td className="py-3 px-4 text-right font-semibold rounded-bl-lg">Total</td>
                <td className="py-3 px-4 text-right font-bold rounded-br-lg">
                  {total} {invoice.currency || 'USD'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Payment Method & Note */}
        <div className="px-8 py-6">
          <p className="font-semibold mb-2">
            Méthode de payement: <span className="font-normal">{invoice.paymentMethod || '-'}</span>
          </p>
          {invoice.note && (
            <div className="mt-4">
              <p className="font-semibold">Note:</p>
              <p className="text-muted-foreground text-sm mt-1 leading-relaxed">
                {invoice.note}
              </p>
            </div>
          )}
        </div>

        {/* Signature Section */}
        <div className="px-8 py-8 relative">
          {/* Decorative curve right */}
          <div className="absolute right-0 bottom-0 w-48 h-48 overflow-hidden pointer-events-none opacity-30">
            <svg viewBox="0 0 200 200" className="w-full h-full">
              <ellipse 
                cx="220" 
                cy="100" 
                rx="120" 
                ry="150" 
                fill="none" 
                stroke="hsl(199 89% 48%)" 
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="flex justify-end">
            <img 
              src={ceoSignature} 
              alt="Signature CEO" 
              className="h-24 object-contain"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="bg-oredy-accent/10 px-8 py-4 text-center mt-auto">
          <p className="font-semibold text-primary">www.oredytech.com</p>
          <p className="text-muted-foreground">+2243851006476</p>
          <p className="text-primary">contact@oredytech.com</p>
        </div>
      </div>
    );
  }
);

InvoicePreview.displayName = 'InvoicePreview';
