import { useUiLanguage } from '@/i18n/uiLanguage';
import { invoicePayment } from '@/lib/invoiceAdvance';
import { Invoice, DocumentTemplate, PAPER_FORMATS, PaperFormat, DocumentType, DOCUMENT_TYPE_LABELS, CurveStyle, ElementPosition, HeaderLayout, FooterAlignment, FooterInfoPlacement, Language, INVOICE_TRANSLATIONS } from '@/types/invoice';
import { LEGAL_FIELD_LABELS, LegalSnapshot, buildLegalParts, isLegalFieldEnabled, normalizeLegalFields } from '@/lib/legalInfo';
import facelecLogo from '@/assets/facelect-logo.png';
import ceoSignature from '@/assets/ceo-signature.png';
import FreeTemplateCanvas from '@/components/templates/FreeTemplateCanvas';

const getDocumentTypeLabel = (docType: DocumentType, lang: Language = 'fr'): string => {
  return DOCUMENT_TYPE_LABELS[docType]?.[lang]?.toUpperCase() || docType.toUpperCase();
};

interface InvoicePreviewProps {
  invoice: Partial<Invoice>;
  template?: DocumentTemplate | null;
  onDownload?: () => void;
  language?: Language;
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

export default function InvoicePreview({ invoice, template, onDownload, companyProfile, language: requestedLanguage = 'fr' }: InvoicePreviewProps) {
  const { lang: uiLang } = useUiLanguage();
  // An English interface produces English documents; other explicit document languages are kept.
  const language: Language = uiLang !== 'fr' && requestedLanguage === 'fr' ? uiLang : requestedLanguage;
  if (template?.layoutMode === 'free') {
    return <FreeTemplateCanvas template={template} invoice={invoice} companyProfile={companyProfile} language={language} />;
  }
  const items = invoice.items || [];
  const total = items.reduce((sum, item) => sum + (item.priceHT || 0) * (item.quantity || 1), 0);
  const t = INVOICE_TRANSLATIONS[language] || INVOICE_TRANSLATIONS.fr;
  const balance = invoicePayment(total, invoice.advanceAmount || 0, invoice.paymentStatus || 'unpaid');
  const hasAdvance = balance.advance > 0;

  // Auto-shrink scale: when there are many line items, reduce titles/headers/footer
  // font sizes so the designations fit comfortably.
  const itemCount = items.length;
  const shrink = itemCount > 25 ? 0.6 : itemCount > 18 ? 0.7 : itemCount > 12 ? 0.8 : itemCount > 8 ? 0.9 : 1;
  const dateLocale = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'fr-FR';

  // Legal company information (RCCM, ID Nat, tax numbers...) shown on documents.
  // Priority: the snapshot stored on the invoice (version used at creation),
  // otherwise the live company profile.
  const showLegalInfo = (template as any)?.showLegalInfo ?? true;
  const legalSnapshot = (invoice as any)?.legalSnapshot as LegalSnapshot | null | undefined;
  const legalValues = (legalSnapshot || companyProfile || null) as LegalSnapshot | null;
  const legalFields = normalizeLegalFields(
    legalSnapshot?.fields ?? (companyProfile as any)?.legalFieldsConfig
  );
  const legalLabels = {
    bank: LEGAL_FIELD_LABELS.bankDetails[language] || LEGAL_FIELD_LABELS.bankDetails.fr,
  };
  const legalParts = showLegalInfo ? buildLegalParts(legalValues, legalFields, language) : [];
  const showBankDetails =
    showLegalInfo && isLegalFieldEnabled(legalFields, 'bankDetails') && !!legalValues?.bankDetails;
  const showLegalMentions =
    showLegalInfo && isLegalFieldEnabled(legalFields, 'legalMentions') && !!legalValues?.legalMentions;


  const formattedDate = (invoice.date ? new Date(invoice.date) : new Date())
    .toLocaleDateString(dateLocale, { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();

  // Use template values or defaults
  const primaryColor = template?.primaryColor || '#10B981';
  const secondaryColor = template?.secondaryColor || '#0EA5E9';
  const headerBgColor = template?.headerBgColor || '#065F46';
  const accentColor = template?.accentColor || '#059669';
  const showCurves = template?.showCurves ?? true;
  const showFooter = template?.showFooter ?? true;
  const signatureSize = template?.signatureSize || 120;
  const logoSize = template?.logoSize || 64;
  const headerTitle = template?.headerTitle || companyProfile?.companyName || 'FACELECT';
  const footerWebsite = template?.footerWebsite || companyProfile?.companyWebsite || 'www.facelect.com';
  const footerPhone = template?.footerPhone || companyProfile?.companyPhone || '+243 851 006 476';
  const footerEmail = template?.footerEmail || companyProfile?.companyEmail || 'contact@facelect.com';
  const logoUrl = template?.logoUrl || facelecLogo;
  const signatureUrl = template?.signatureUrl || ceoSignature;
  const stampUrl = template?.stampUrl;
  const stampSize = template?.stampSize || 80;
  const curveStyle: CurveStyle = template?.curveStyle || 'wave';
  const signaturePosition: ElementPosition = template?.signaturePosition || 'right';
  const headerLayout: HeaderLayout = template?.headerLayout || 'left';
  const signatureStampOverlap = template?.signatureStampOverlap ?? false;
  const signatureStampOffsetX = template?.signatureStampOffsetX ?? 0;
  const signatureStampOffsetY = template?.signatureStampOffsetY ?? 0;
  const fontFamily = template?.fontFamily || 'Inter';
  const paperFormat: PaperFormat = template?.paperFormat || 'A4';
  const marginTop = template?.marginTop || 20;
  const marginBottom = template?.marginBottom || 20;
  const marginLeft = template?.marginLeft || 20;
  const marginRight = template?.marginRight || 20;
  const headerHeight = template?.headerHeight || 80;
  const footerHeight = template?.footerHeight || 60;
  const textColor = template?.textColor || '#1f2937';
  const headerTextColor = template?.headerTextColor || '#ffffff';
  const tableHeaderTextColor = template?.tableHeaderTextColor || '#ffffff';
  const footerTextColor = template?.footerTextColor || '#6b7280';
  const watermark = template?.watermark;
  const footerAlignment: FooterAlignment = template?.footerAlignment || 'center';
  const footerInfoPlacement: FooterInfoPlacement = template?.footerInfoPlacement || (showFooter ? 'footer' : 'header');
  // If footer is disabled, force info to header
  const effectiveInfoPlacement: FooterInfoPlacement = showFooter ? footerInfoPlacement : 'header';

  const paper = PAPER_FORMATS[paperFormat];
  const isReceipt = paper.category === 'receipt';
  const isThermal = paperFormat === 'THERMAL_80' || paperFormat === 'THERMAL_57';
  const mmToPx = 3.78;
  const widthPx = paper.width * mmToPx;
  const heightPx = paper.height * mmToPx;
  const baseFontSize = isThermal ? 10 : isReceipt ? 12 : 14;
  const titleFontSize = (isThermal ? 14 : isReceipt ? 18 : 48) * shrink;
  const headerTitleSize = (isThermal ? 12 : isReceipt ? 16 : 30) * shrink;

  // Company info lines for footer/header
  const companyAddress = companyProfile?.companyAddress || '';
  const companyCity = companyProfile?.companyCity || '';
  const companyCountry = companyProfile?.companyCountry || '';
  const companyPostalCode = companyProfile?.companyPostalCode || '';
  const companyFullAddress = [companyAddress, companyCity, companyPostalCode, companyCountry].filter(Boolean).join(', ');

  // Footer alignment style
  const getFooterTextAlign = (): 'left' | 'center' | 'right' => footerAlignment;

  // Header layout helpers
  const getHeaderFlexDirection = (): string => {
    if (headerLayout === 'stacked-center') return 'flex-col items-center text-center';
    return 'flex-row';
  };
  
  const getHeaderJustify = (): string => {
    switch (headerLayout) {
      case 'center': case 'stacked-center': return 'justify-center';
      case 'right': return 'justify-end';
      case 'logo-left-text-right': return 'justify-between';
      case 'logo-right-text-left': return 'justify-between flex-row-reverse';
      default: return 'justify-start';
    }
  };

  // Company info block for header (when footerInfoPlacement === 'header')
  const renderCompanyInfoInHeader = () => {
    if (effectiveInfoPlacement !== 'header' || isThermal) return null;
    return (
      <div className="mt-2" style={{ color: `${headerTextColor}CC`, fontSize: `${baseFontSize * 0.7}px` }}>
        {companyFullAddress && <p>{companyFullAddress}</p>}
        <p>{[footerPhone, footerEmail].filter(Boolean).join(' | ')}</p>
        {footerWebsite && <p>{footerWebsite}</p>}
      </div>
    );
  };

  return (
    <div
      data-invoice-page
      data-paper-format={paperFormat}
      className="bg-white shadow-2xl relative overflow-hidden flex flex-col"
      style={{
        fontFamily: `'${fontFamily}', sans-serif`,
        width: `${widthPx}px`,
        minHeight: `${heightPx}px`,
        fontSize: `${baseFontSize}px`,
        color: textColor,
      }}
    >
      {/* Watermark */}
      {watermark?.enabled && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-0" style={{ opacity: watermark.opacity / 100 }}>
          {watermark.useImage && watermark.imageUrl ? (
            watermark.repeat ? (
              <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-16" style={{ transform: `rotate(${watermark.rotation}deg)` }}>
                {Array.from({ length: 12 }).map((_, i) => (
                  <img key={i} src={watermark.imageUrl} alt="" style={{ width: `${watermark.fontSize * 2}px`, height: `${watermark.fontSize * 2}px` }} className="object-contain" />
                ))}
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center" style={{ transform: `rotate(${watermark.rotation}deg)` }}>
                <img src={watermark.imageUrl} alt="" style={{ width: `${watermark.fontSize * 3}px`, height: `${watermark.fontSize * 3}px` }} className="object-contain" />
              </div>
            )
          ) : (
            watermark.repeat ? (
              <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-16" style={{ transform: `rotate(${watermark.rotation}deg)` }}>
                {Array.from({ length: 20 }).map((_, i) => (
                  <span key={i} style={{ fontSize: `${watermark.fontSize}px`, color: watermark.color }} className="font-bold whitespace-nowrap">
                    {watermark.text}
                  </span>
                ))}
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center" style={{ transform: `rotate(${watermark.rotation}deg)` }}>
                <span style={{ fontSize: `${watermark.fontSize}px`, color: watermark.color }} className="font-bold">
                  {watermark.text}
                </span>
              </div>
            )
          )}
        </div>
      )}

      {/* Header */}
      <div
        className="relative overflow-hidden"
        style={{ 
          background: `linear-gradient(135deg, ${headerBgColor}, ${accentColor})`,
          minHeight: isThermal ? '40px' : `${headerHeight}px`,
          padding: isThermal ? '8px' : `${marginTop * mmToPx * 0.5}px ${marginLeft * mmToPx}px`,
        }}
      >
        {!isThermal && <div className="absolute -left-20 -top-20 w-40 h-40 bg-white/5 rounded-full" />}
        <div className={`relative flex items-center gap-4 ${getHeaderFlexDirection()} ${getHeaderJustify()}`} style={{ gap: isThermal ? '4px' : '16px' }}>
          <div
            className="rounded-lg flex-shrink-0"
            style={{ backgroundColor: accentColor, padding: isThermal ? '2px' : '8px' }}
          >
            <img src={logoUrl} alt="Logo" style={{ width: isThermal ? 24 : logoSize, height: isThermal ? 24 : logoSize }} className="object-contain" />
          </div>
          <div>
            <h1 className="font-bold tracking-wide" style={{ fontSize: `${headerTitleSize}px`, color: headerTextColor }}>
              {headerTitle}
            </h1>
            {!isThermal && effectiveInfoPlacement !== 'header' && (
              <p className="mt-1" style={{ fontSize: `${baseFontSize * 0.8}px`, color: `${headerTextColor}99` }}>
                {footerWebsite}
              </p>
            )}
            {renderCompanyInfoInHeader()}
          </div>
        </div>
        {showCurves && !isThermal && curveStyle !== 'none' && (
          <svg className="absolute bottom-0 left-0 w-full" height="20" viewBox="0 0 1440 20" preserveAspectRatio="none">
            {curveStyle === 'wave' && <path d="M0,20 C480,0 960,20 1440,10 L1440,20 L0,20 Z" fill="white" />}
            {curveStyle === 'arc' && <path d="M0,20 Q720,-10 1440,20 L1440,20 L0,20 Z" fill="white" />}
            {curveStyle === 'zigzag' && <path d="M0,20 L180,5 L360,20 L540,5 L720,20 L900,5 L1080,20 L1260,5 L1440,20 L1440,20 L0,20 Z" fill="white" />}
            {curveStyle === 'double-wave' && <><path d="M0,15 C360,0 720,20 1440,8 L1440,20 L0,20 Z" fill="white" fillOpacity="0.5" /><path d="M0,20 C480,5 960,20 1440,12 L1440,20 L0,20 Z" fill="white" /></>}
            {curveStyle === 'diagonal' && <path d="M0,20 L1440,0 L1440,20 L0,20 Z" fill="white" />}
            {curveStyle === 'corner-circles' && <><circle cx="0" cy="20" r="30" fill="white" fillOpacity="0.3" /><circle cx="1440" cy="20" r="30" fill="white" fillOpacity="0.3" /><path d="M0,20 L1440,20 L1440,20 L0,20 Z" fill="white" /></>}
          </svg>
        )}
      </div>

      {/* Document Content - flex-grow to push footer to bottom */}
      <div 
        className="relative flex-grow"
        style={{ 
          padding: isThermal 
            ? '8px' 
            : `${marginTop * mmToPx * 0.5}px ${marginRight * mmToPx}px ${marginBottom * mmToPx * 0.5}px ${marginLeft * mmToPx}px` 
        }}
      >
        {showCurves && !isThermal && curveStyle !== 'none' && (
          <div className="absolute left-0 top-0 w-48 h-64 overflow-hidden pointer-events-none opacity-30">
            <svg viewBox="0 0 200 300" className="w-full h-full">
              {curveStyle === 'wave' && <ellipse cx="-20" cy="150" rx="120" ry="200" fill="none" stroke={primaryColor} strokeWidth="2" />}
              {curveStyle === 'arc' && <path d="M0,0 Q100,150 0,300" fill="none" stroke={primaryColor} strokeWidth="2" />}
              {curveStyle === 'zigzag' && <polyline points="0,0 40,50 0,100 40,150 0,200 40,250 0,300" fill="none" stroke={primaryColor} strokeWidth="2" />}
              {curveStyle === 'double-wave' && <><ellipse cx="-20" cy="150" rx="120" ry="200" fill="none" stroke={primaryColor} strokeWidth="2" /><ellipse cx="-40" cy="150" rx="100" ry="180" fill="none" stroke={primaryColor} strokeWidth="1.5" /></>}
              {curveStyle === 'diagonal' && <line x1="0" y1="0" x2="200" y2="300" stroke={primaryColor} strokeWidth="2" />}
              {curveStyle === 'corner-circles' && <><circle cx="0" cy="0" r="80" fill="none" stroke={primaryColor} strokeWidth="2" /><circle cx="0" cy="0" r="120" fill="none" stroke={primaryColor} strokeWidth="1.5" /></>}
            </svg>
          </div>
        )}

        {/* Document Info */}
        {/* Continuation pages of a long PDF: compact reminder of the document */}
        <div data-pdf-not-first className="justify-between items-baseline" style={{ display: 'none', marginBottom: '12px', fontSize: `${baseFontSize * 0.9}px` }}>
          <p>
            <span className="font-black" style={{ color: primaryColor, fontSize: `${baseFontSize * 1.3}px` }}>
              {getDocumentTypeLabel(invoice.documentType || 'facture', language)}
            </span>
            <span className="text-gray-500"> · No. {invoice.invoiceNumber || '000001'}</span>
          </p>
          <p className="text-gray-500">{formattedDate}</p>
        </div>

        <div data-pdf-first-only data-pdf-compact="mb" className="flex justify-between items-start mb-4" style={{ marginBottom: isThermal ? '8px' : '24px' }}>
          <div>
              <h2 className="font-black tracking-tight" style={{ color: primaryColor, fontSize: `${titleFontSize}px` }}>
                {getDocumentTypeLabel(invoice.documentType || 'facture', language)}
            </h2>
            <p className="text-gray-500" style={{ fontSize: `${baseFontSize}px` }}>
              No. {invoice.invoiceNumber || '000001'}
            </p>
            {invoice.isCreditSale && (
              <p className="mt-1 font-semibold" style={{ color: '#dc2626', fontSize: `${baseFontSize * 0.9}px` }}>
                  💳 {t.creditSale.toUpperCase()}
              </p>
            )}
          </div>
          {!isThermal && (
            <div className="text-right">
                <p className="text-gray-500" style={{ fontSize: `${baseFontSize * 0.85}px` }}>{t.date}:</p>
              <p className="font-semibold" style={{ fontSize: `${baseFontSize}px` }}>{formattedDate}</p>
            </div>
          )}
        </div>

        {/* Client Info */}
        {!isThermal && (
          <div data-pdf-first-only data-pdf-compact="mb" className="grid grid-cols-2 gap-4 mb-6" style={{ marginBottom: isReceipt ? '12px' : '24px' }}>
            <div>
              {companyProfile?.companyName && (
                <div className="mb-3">
                  <p className="text-gray-500 mb-1" style={{ fontSize: `${baseFontSize * 0.85}px` }}>{language === 'en' ? 'From' : language === 'es' ? 'Emisor' : 'Émetteur'}:</p>
                  <p className="font-bold text-gray-900" style={{ fontSize: `${baseFontSize * 1.1}px` }}>{companyProfile.companyName}</p>
                  {companyProfile.companyAddress && <p className="text-gray-600" style={{ fontSize: `${baseFontSize * 0.9}px` }}>{companyProfile.companyAddress}</p>}
                  {(companyProfile.companyCity || companyProfile.companyCountry) && (
                    <p className="text-gray-600" style={{ fontSize: `${baseFontSize * 0.9}px` }}>
                      {[companyProfile.companyCity, companyProfile.companyPostalCode, companyProfile.companyCountry].filter(Boolean).join(', ')}
                    </p>
                  )}
                  {legalParts.length > 0 && (
                    <p className="text-gray-500 leading-snug" style={{ fontSize: `${baseFontSize * 0.78}px` }}>
                      {legalParts.join(' • ')}
                    </p>
                  )}
                </div>
              )}
              <p className="text-gray-500 mb-1" style={{ fontSize: `${baseFontSize * 0.85}px` }}>{t.client}:</p>
              <p className="font-bold text-gray-900" style={{ fontSize: `${baseFontSize * 1.1}px` }}>{invoice.clientName || '-'}</p>
              {invoice.clientWebsite && <p className="text-gray-600" style={{ fontSize: `${baseFontSize * 0.9}px` }}>{invoice.clientWebsite}</p>}
              <p className="text-gray-600" style={{ fontSize: `${baseFontSize * 0.9}px` }}>{language === 'en' ? 'Tax ID' : language === 'es' ? 'NIF' : 'No TVA'} : {invoice.clientTVA || '-'}</p>
            </div>
            <div>
              <p className="text-gray-500 mb-1" style={{ fontSize: `${baseFontSize * 0.85}px` }}>{language === 'en' ? 'Payment details' : language === 'es' ? 'Detalles de pago' : 'Détails du paiement'} :</p>
              <p className="font-medium" style={{ fontSize: `${baseFontSize}px` }}>
                {language === 'en' ? 'Status' : language === 'es' ? 'Estado' : 'Statut'} : {invoice.isCreditSale ? `💳 ${t.creditSale}` : invoice.paymentStatus === 'paid' ? t.paid : hasAdvance ? t.partial : t.unpaid}
              </p>
              <p className="font-medium" style={{ fontSize: `${baseFontSize}px` }}>
                {language === 'en' ? 'Amount' : language === 'es' ? 'Monto' : 'Montant'} : {total} {invoice.currency || 'USD'}
              </p>
              {hasAdvance && (
                <>
                  <p className="font-medium" style={{ fontSize: `${baseFontSize}px` }}>
                    {t.advance} : {balance.advance.toLocaleString()} {invoice.currency || 'USD'}
                  </p>
                  <p className="font-bold" style={{ fontSize: `${baseFontSize}px` }}>
                    {t.balanceDue} : {balance.remaining.toLocaleString()} {invoice.currency || 'USD'}
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Thermal: compact client info */}
        {isThermal && (
          <div className="mb-2 border-b border-dashed border-gray-300 pb-2">
            <p className="font-bold" style={{ fontSize: `${baseFontSize}px` }}>{invoice.clientName || '-'}</p>
            <p style={{ fontSize: `${baseFontSize * 0.9}px` }}>{formattedDate}</p>
            {invoice.isCreditSale && <p style={{ fontSize: `${baseFontSize * 0.8}px`, color: '#dc2626' }}>💳 Crédit</p>}
          </div>
        )}

        {/* Items Table */}
        <div data-pdf-compact="mb" style={{ marginBottom: isThermal ? '8px' : '16px' }}>
          <table className="w-full border-collapse" style={{ fontSize: `${baseFontSize}px` }}>
            <thead>
              <tr style={{ backgroundColor: secondaryColor }}>
                <th className="text-left font-semibold" style={{ padding: isThermal ? '4px' : '12px 16px', borderTopLeftRadius: isThermal ? '0' : '8px', color: tableHeaderTextColor }}>
                  {t.description}
                </th>
                {!isThermal && (
                  <th className="text-center font-semibold" style={{ padding: '12px 16px', width: '60px', color: tableHeaderTextColor }}>{t.quantity.slice(0, 4)}.</th>
                )}
                <th className="text-right font-semibold" style={{ padding: isThermal ? '4px' : '12px 16px', width: isThermal ? '60px' : '100px', borderTopRightRadius: isThermal ? '0' : '8px', color: tableHeaderTextColor, whiteSpace: 'nowrap' }}>
                  {isThermal ? (language === 'en' ? 'Price' : language === 'es' ? 'Precio' : 'Prix') : t.unitPrice}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.length > 0 ? (
                items.map((item, idx) => (
                  <tr key={item.id || idx} data-pdf-item-row className="border-b border-gray-200" style={{ breakInside: 'avoid' }}>
                    <td style={{ padding: isThermal ? '4px' : `${10 * shrink}px ${16 * shrink}px` }}>
                      <p className="text-gray-900 font-medium">{item.designation}</p>
                      {item.description && !isThermal && (
                        <p className="text-gray-500 mt-1" style={{ fontSize: '8px', lineHeight: '1.3' }}>{item.description}</p>
                      )}
                      {isThermal && <span className="text-gray-500"> x{item.quantity || 1}</span>}
                    </td>
                    {!isThermal && <td className="text-center" style={{ padding: `${10 * shrink}px ${16 * shrink}px` }}>{item.quantity || 1}</td>}
                    <td className="text-right font-medium" style={{ padding: isThermal ? '4px' : `${10 * shrink}px ${16 * shrink}px`, whiteSpace: 'nowrap' }}>
                      {(item.priceHT * (item.quantity || 1)).toLocaleString()}
                    </td>
                  </tr>
                ))
              ) : (
                <tr className="border-b border-gray-200">
                  <td className="text-gray-400 italic" colSpan={isThermal ? 2 : 3} style={{ padding: isThermal ? '4px' : '16px' }}>
                    {language === 'en' ? 'No items' : language === 'es' ? 'Sin artículos' : 'Aucune désignation'}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot data-pdf-last-only>
              <tr style={{ backgroundColor: secondaryColor }}>
                <td colSpan={isThermal ? 1 : 2} className="text-right font-semibold" style={{ padding: isThermal ? '4px' : '12px 16px', borderBottomLeftRadius: isThermal ? '0' : '8px', color: tableHeaderTextColor }}>
                  {t.total}
                </td>
                <td className="text-right font-bold" style={{ padding: isThermal ? '4px' : '12px 16px', borderBottomRightRadius: isThermal ? '0' : '8px', color: tableHeaderTextColor, whiteSpace: 'nowrap' }}>
                  {total.toLocaleString()} {invoice.currency || 'USD'}
                </td>
              </tr>
              {hasAdvance && (
                <>
                  <tr className="border-b border-gray-200">
                    <td colSpan={isThermal ? 1 : 2} className="text-right" style={{ padding: isThermal ? '4px' : '8px 16px' }}>
                      {t.advance}
                    </td>
                    <td className="text-right font-medium" style={{ padding: isThermal ? '4px' : '8px 16px', whiteSpace: 'nowrap' }}>
                      − {balance.advance.toLocaleString()} {invoice.currency || 'USD'}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={isThermal ? 1 : 2} className="text-right font-semibold" style={{ padding: isThermal ? '4px' : '8px 16px' }}>
                      {t.balanceDue}
                    </td>
                    <td className="text-right font-bold" style={{ padding: isThermal ? '4px' : '8px 16px', color: primaryColor, whiteSpace: 'nowrap' }}>
                      {balance.remaining.toLocaleString()} {invoice.currency || 'USD'}
                    </td>
                  </tr>
                </>
              )}
            </tfoot>
          </table>
          <p data-pdf-continued style={{ display: 'none', textAlign: 'right', fontSize: `${baseFontSize * 0.75}px`, color: '#6b7280', marginTop: '6px' }}>
            {language === 'en' ? 'Continued on next page…' : language === 'es' ? 'Continúa en la página siguiente…' : 'Suite à la page suivante…'}
          </p>
        </div>

        {/* Payment Method & Note */}
        {!isThermal && (
          <div data-pdf-last-only data-pdf-compact="mb" style={{ marginBottom: '24px' }}>
            <p className="font-semibold" style={{ fontSize: `${baseFontSize}px` }}>
              {t.paymentMethod}: <span className="font-normal">{invoice.paymentMethod || '-'}</span>
            </p>
            {invoice.note && (
              <div className="mt-4">
                <p className="font-semibold">{t.notes}:</p>
                <p className="text-gray-600 mt-1" style={{ fontSize: `${baseFontSize * 0.9}px` }}>{invoice.note}</p>
              </div>
            )}
            {showBankDetails && (
              <div className="mt-3">
                <p className="font-semibold" style={{ fontSize: `${baseFontSize * 0.9}px` }}>{legalLabels.bank}:</p>
                <p className="text-gray-600 whitespace-pre-line" style={{ fontSize: `${baseFontSize * 0.85}px` }}>{legalValues?.bankDetails}</p>
              </div>
            )}
          </div>
        )}

        {/* Signature & Stamp */}
        {!isThermal && (
          <div data-pdf-last-only data-pdf-compact="pad" className="relative" style={{ padding: '20px 0' }}>
            {showCurves && curveStyle !== 'none' && (
              <div className="absolute right-0 bottom-0 w-48 h-48 overflow-hidden pointer-events-none opacity-30">
                <svg viewBox="0 0 200 200" className="w-full h-full">
                  {curveStyle === 'wave' && <ellipse cx="220" cy="100" rx="120" ry="150" fill="none" stroke={primaryColor} strokeWidth="2" />}
                  {curveStyle === 'arc' && <path d="M200,0 Q100,100 200,200" fill="none" stroke={primaryColor} strokeWidth="2" />}
                  {curveStyle === 'zigzag' && <polyline points="200,0 160,40 200,80 160,120 200,160 160,200" fill="none" stroke={primaryColor} strokeWidth="2" />}
                  {curveStyle === 'double-wave' && <><ellipse cx="220" cy="100" rx="120" ry="150" fill="none" stroke={primaryColor} strokeWidth="2" /><ellipse cx="240" cy="100" rx="100" ry="130" fill="none" stroke={primaryColor} strokeWidth="1.5" /></>}
                  {curveStyle === 'diagonal' && <line x1="200" y1="0" x2="0" y2="200" stroke={primaryColor} strokeWidth="2" />}
                  {curveStyle === 'corner-circles' && <><circle cx="200" cy="200" r="80" fill="none" stroke={primaryColor} strokeWidth="2" /><circle cx="200" cy="200" r="120" fill="none" stroke={primaryColor} strokeWidth="1.5" /></>}
                </svg>
              </div>
            )}
            <div className={`flex ${signatureStampOverlap ? 'relative' : 'items-end gap-4'} ${
              signaturePosition === 'left' ? 'justify-start' : 
              signaturePosition === 'center' ? 'justify-center' : 'justify-end'
            }`}>
              {signatureStampOverlap ? (
                <div className="relative" style={{ height: Math.max(signatureSize, stampSize || 0) + 20 }}>
                  <img
                    src={signatureUrl}
                    alt="Signature"
                    style={{ height: signatureSize, position: 'relative', zIndex: 1 }}
                    className="object-contain"
                  />
                  {stampUrl && (
                    <img
                      src={stampUrl}
                      alt="Cachet"
                      style={{ 
                        width: stampSize, 
                        height: stampSize, 
                        position: 'absolute',
                        top: `${signatureStampOffsetY}px`,
                        left: `${signatureStampOffsetX}px`,
                        zIndex: 2,
                      }}
                      className="object-contain opacity-80"
                    />
                  )}
                </div>
              ) : (
                <>
                  {stampUrl && (
                    <img src={stampUrl} alt="Cachet" style={{ width: stampSize, height: stampSize }} className="object-contain opacity-80" />
                  )}
                  <img src={signatureUrl} alt="Signature" style={{ height: signatureSize }} className="object-contain" />
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer - Fixed at bottom via flex */}
      {showFooter && (
        <div
          className="mt-auto"
          style={{ 
            backgroundColor: `${secondaryColor}15`,
            padding: isThermal ? '4px' : `${footerHeight * 0.3}px ${marginLeft * mmToPx}px`,
            minHeight: isThermal ? 'auto' : `${footerHeight}px`,
            textAlign: getFooterTextAlign(),
            borderTop: `1px solid ${secondaryColor}30`,
          }}
        >
          {effectiveInfoPlacement === 'footer' && !isThermal && (
            <>
              {companyFullAddress && (
                <p style={{ color: footerTextColor, fontSize: `${baseFontSize * 0.7}px`, marginBottom: '2px' }}>
                  {companyFullAddress}
                </p>
              )}
            </>
          )}
          <p className="font-semibold" style={{ color: primaryColor, fontSize: `${baseFontSize * 0.85}px` }}>
            {footerWebsite}
          </p>
          {!isThermal && (
            <>
              <p style={{ color: footerTextColor, fontSize: `${baseFontSize * 0.8}px` }}>{footerPhone}</p>
              <p style={{ color: primaryColor, fontSize: `${baseFontSize * 0.8}px` }}>{footerEmail}</p>
            </>
          )}
          {legalParts.length > 0 && (
            <p style={{ color: footerTextColor, fontSize: `${baseFontSize * 0.65}px`, marginTop: '2px' }}>
              {legalParts.join(' • ')}
            </p>
          )}
          {showLegalMentions && (
            <p style={{ color: footerTextColor, fontSize: `${baseFontSize * 0.65}px`, marginTop: '2px' }}>
              {legalValues?.legalMentions}
            </p>
          )}
        </div>
      )}

      {/* Thermal: Tear line */}
      {isThermal && (
        <div className="border-t border-dashed border-gray-400 mt-2 pt-1 text-center">
          <p className="text-gray-400" style={{ fontSize: '8px' }}>{t.thankYou}</p>
        </div>
      )}
      <p style={{ textAlign: 'center', fontSize: '7px', color: '#9ca3af', padding: '2px 0' }}>
        Créé avec FACELECT · facelect.com<span data-pdf-page-label />
      </p>
    </div>
  );
}
