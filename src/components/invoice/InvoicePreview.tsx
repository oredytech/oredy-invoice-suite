import { Invoice, DocumentTemplate, InvoiceItem } from '@/types/invoice';
import oredyLogo from '@/assets/oredy-logo.png';
import ceoSignature from '@/assets/ceo-signature.png';

const documentTypeLabels = {
  facture: 'FACTURE',
  proforma: 'FACTURE PROFORMA',
  recu: 'REÇU',
};

interface InvoicePreviewProps {
  invoice: Partial<Invoice>;
  template?: DocumentTemplate | null;
  onDownload?: () => void;
}

export default function InvoicePreview({ invoice, template, onDownload }: InvoicePreviewProps) {
  const items = invoice.items || [];
  const total = items.reduce((sum, item) => sum + (item.priceHT || 0) * (item.quantity || 1), 0);

  const formattedDate = invoice.date
    ? new Date(invoice.date).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).toUpperCase()
    : new Date().toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).toUpperCase();

  // Use template colors or defaults
  const primaryColor = template?.primaryColor || '#0EA5E9';
  const secondaryColor = template?.secondaryColor || '#14B8A6';
  const headerBgColor = template?.headerBgColor || '#0c2d48';
  const accentColor = template?.accentColor || '#1e3a5f';
  const showCurves = template?.showCurves ?? true;
  const showFooter = template?.showFooter ?? true;
  const signatureSize = template?.signatureSize || 120;
  const logoSize = template?.logoSize || 64;
  const headerTitle = template?.headerTitle || 'OREDY TECHNOLOGIES';
  const footerWebsite = template?.footerWebsite || 'www.oredytech.com';
  const footerPhone = template?.footerPhone || '+243 851 006 476';
  const footerEmail = template?.footerEmail || 'contact@oredytech.com';
  const logoUrl = template?.logoUrl || oredyLogo;
  const signatureUrl = template?.signatureUrl || ceoSignature;

  return (
    <div
      className="bg-white w-full max-w-[210mm] mx-auto shadow-2xl relative"
      style={{
        fontFamily: 'Inter, sans-serif',
        minHeight: '297mm',
      }}
    >
      {/* Header */}
      <div
        className="relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${headerBgColor}, ${accentColor})` }}
      >
        <div className="absolute -left-20 -top-20 w-40 h-40 bg-white/5 rounded-full" />
        <div className="relative px-8 py-6">
          <div className="flex items-center gap-4">
            <div
              className="p-2 rounded-lg"
              style={{ backgroundColor: accentColor }}
            >
              <img
                src={logoUrl}
                alt="Logo"
                style={{ width: logoSize, height: logoSize }}
                className="object-contain"
              />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white tracking-wide">{headerTitle}</h1>
              <p className="text-sm mt-1" style={{ color: `${primaryColor}80` }}>
                {footerWebsite}
              </p>
            </div>
          </div>
        </div>
        {showCurves && (
          <svg
            className="absolute bottom-0 left-0 w-full"
            height="20"
            viewBox="0 0 1440 20"
            preserveAspectRatio="none"
          >
            <path d="M0,20 C480,0 960,20 1440,10 L1440,20 L0,20 Z" fill="white" />
          </svg>
        )}
      </div>

      {/* Document Info */}
      <div className="px-8 pt-8 pb-4 relative">
        {showCurves && (
          <div className="absolute left-0 top-0 w-48 h-64 overflow-hidden pointer-events-none opacity-30">
            <svg viewBox="0 0 200 300" className="w-full h-full">
              <ellipse
                cx="-20"
                cy="150"
                rx="120"
                ry="200"
                fill="none"
                stroke={primaryColor}
                strokeWidth="2"
              />
            </svg>
          </div>
        )}
        <div className="flex justify-between items-start">
          <div>
            <h2
              className="text-5xl font-black tracking-tight"
              style={{ color: primaryColor }}
            >
              {documentTypeLabels[invoice.documentType || 'facture']}
            </h2>
            <p className="text-lg text-gray-500 mt-1">
              No. {invoice.invoiceNumber || '000001'}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500">Date:</p>
            <p className="font-semibold">{formattedDate}</p>
          </div>
        </div>
      </div>

      {/* Client Info */}
      <div className="px-8 py-6 grid grid-cols-2 gap-8">
        <div>
          <p className="text-sm text-gray-500 mb-2">Client facturé:</p>
          <p className="font-bold text-lg text-gray-900">{invoice.clientName || '-'}</p>
          {invoice.clientWebsite && (
            <p className="text-gray-600">{invoice.clientWebsite}</p>
          )}
          <p className="text-gray-600">No TVA : {invoice.clientTVA || '-'}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500 mb-2">Détails du paiement :</p>
          <p className="font-medium">
            Statut : {invoice.paymentStatus === 'paid' ? 'Payé' : 'À Payer'}
          </p>
          <p className="font-medium">
            Montant : {total} {invoice.currency || 'USD'}
          </p>
        </div>
      </div>

      {/* Items Table */}
      <div className="px-8 py-4">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ backgroundColor: secondaryColor }}>
              <th className="py-3 px-4 text-left font-semibold text-white rounded-tl-lg">
                Désignation
              </th>
              <th className="py-3 px-4 text-center font-semibold text-white w-20">
                Qté
              </th>
              <th className="py-3 px-4 text-right font-semibold text-white w-32 rounded-tr-lg">
                Prix HT
              </th>
            </tr>
          </thead>
          <tbody>
            {items.length > 0 ? (
              items.map((item, idx) => (
                <tr key={item.id || idx} className="border-b border-gray-200">
                  <td className="py-4 px-4">
                    <p className="text-gray-900 font-medium">{item.designation}</p>
                    {item.description && (
                      <p className="text-sm text-gray-500 mt-1">{item.description}</p>
                    )}
                  </td>
                  <td className="py-4 px-4 text-center">{item.quantity || 1}</td>
                  <td className="py-4 px-4 text-right font-medium">
                    {(item.priceHT * (item.quantity || 1)).toLocaleString()}
                  </td>
                </tr>
              ))
            ) : (
              <tr className="border-b border-gray-200">
                <td className="py-4 px-4 text-gray-400 italic" colSpan={3}>
                  Aucune désignation
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr style={{ backgroundColor: secondaryColor }}>
              <td colSpan={2} className="py-3 px-4 text-right font-semibold text-white rounded-bl-lg">
                Total
              </td>
              <td className="py-3 px-4 text-right font-bold text-white rounded-br-lg">
                {total.toLocaleString()} {invoice.currency || 'USD'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Payment Method & Note */}
      <div className="px-8 py-6">
        <p className="font-semibold mb-2">
          Méthode de paiement: <span className="font-normal">{invoice.paymentMethod || '-'}</span>
        </p>
        {invoice.note && (
          <div className="mt-4">
            <p className="font-semibold">Note:</p>
            <p className="text-gray-600 text-sm mt-1">{invoice.note}</p>
          </div>
        )}
      </div>

      {/* Signature */}
      <div className="px-8 py-8 relative">
        {showCurves && (
          <div className="absolute right-0 bottom-0 w-48 h-48 overflow-hidden pointer-events-none opacity-30">
            <svg viewBox="0 0 200 200" className="w-full h-full">
              <ellipse
                cx="220"
                cy="100"
                rx="120"
                ry="150"
                fill="none"
                stroke={primaryColor}
                strokeWidth="2"
              />
            </svg>
          </div>
        )}
        <div className="flex justify-end">
          <img
            src={signatureUrl}
            alt="Signature"
            style={{ height: signatureSize }}
            className="object-contain"
          />
        </div>
      </div>

      {/* Footer */}
      {showFooter && (
        <div
          className="px-8 py-4 text-center mt-auto"
          style={{ backgroundColor: `${secondaryColor}15` }}
        >
          <p className="font-semibold" style={{ color: primaryColor }}>
            {footerWebsite}
          </p>
          <p className="text-gray-600">{footerPhone}</p>
          <p style={{ color: primaryColor }}>{footerEmail}</p>
        </div>
      )}
    </div>
  );
}
