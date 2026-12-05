import type { DocumentTemplate, Invoice, InvoiceItem, Language } from '@/types/invoice';
import { INVOICE_TRANSLATIONS, PAPER_FORMATS } from '@/types/invoice';
import facelecLogo from '@/assets/facelect-logo.png';
import ceoSignature from '@/assets/ceo-signature.png';
import {
  FREE_CANVAS_VERSION,
  MM_TO_PX,
  type CompanyProfileLike,
  type FreeTemplateElement,
  invoiceTotal,
  normalizeFreeElements,
  paginateFreeItems,
  resolveFreeField,
  resolveImageSource,
} from '@/lib/freeTemplate';
import { freeElementStyle } from '@/lib/freeElementStyle';

function ItemsBlock({ element, items, invoice, language }: { element: FreeTemplateElement; items: InvoiceItem[]; invoice: Partial<Invoice>; language: Language }) {
  const t = INVOICE_TRANSLATIONS[language] || INVOICE_TRANSLATIONS.fr;
  const total = invoiceTotal(invoice);
  const currency = invoice.currency || 'USD';
  return (
    <div className="flex h-full w-full flex-col" style={{ fontSize: element.fontSize }}>
      <div className="grid grid-cols-[1fr_64px_110px] shrink-0 font-semibold" style={{ backgroundColor: element.backgroundColor, color: element.color === '#1f2937' ? '#ffffff' : element.color, borderRadius: Math.min(element.borderRadius, 8) }}>
        <span className="px-3 py-2">{t.description}</span><span className="px-2 py-2 text-center">{t.quantity}</span><span className="px-3 py-2 text-right whitespace-nowrap">{t.unitPrice}</span>
      </div>
      <div className="min-h-0 flex-1">
        {items.map((item) => (
          <div key={item.id} data-pdf-item-row className="grid grid-cols-[1fr_64px_110px] border-b" style={{ borderColor: element.borderColor === 'transparent' ? '#e5e7eb' : element.borderColor }}>
            <span className="min-w-0 px-3 py-2"><span className="block truncate">{item.designation}</span>{item.description && <span className="block truncate text-[8px] opacity-70">{item.description}</span>}</span>
            <span className="px-2 py-2 text-center">{item.quantity ?? 1}</span>
            <span className="px-3 py-2 text-right whitespace-nowrap">{((item.priceHT || 0) * (item.quantity ?? 1)).toLocaleString()}</span>
          </div>
        ))}
        {!items.length && <p className="p-4 text-center opacity-60">{language === 'en' ? 'No items' : 'Aucune désignation'}</p>}
      </div>
      <div className="mt-auto flex shrink-0 justify-end gap-3 px-3 py-2 font-bold" style={{ color: element.color }}><span>{t.total}</span><span className="whitespace-nowrap">{total.toLocaleString()} {currency}</span></div>
    </div>
  );
}

export function FreeElementContent({ element, invoice, template, profile, language, items }: {
  element: FreeTemplateElement;
  invoice: Partial<Invoice>;
  template: Partial<DocumentTemplate>;
  profile: CompanyProfileLike;
  language: Language;
  items?: InvoiceItem[];
}) {
  if (element.kind === 'items') return <ItemsBlock element={element} items={items ?? invoice.items ?? []} invoice={invoice} language={language} />;
  if (element.kind === 'image') {
    const src = resolveImageSource(element, template, { logo: facelecLogo, signature: ceoSignature });
    return src ? <img src={src} alt={element.name} className="h-full w-full" style={{ objectFit: element.objectFit }} draggable={false} /> : <span className="flex h-full items-center justify-center text-xs opacity-60">{element.name}</span>;
  }
  if (element.kind === 'shape' || element.kind === 'line') return null;
  const value = element.kind === 'field' ? resolveFreeField(element.field, invoice, template, profile, language) : element.content;
  return <div className="h-full w-full whitespace-pre-wrap break-words px-1 py-0.5" data-no-translate={element.kind === 'text' ? true : undefined}>{value}</div>;
}

function FreePage({ template, invoice, profile, language, elements, items, pageNumber, pageCount }: {
  template: Partial<DocumentTemplate>;
  invoice: Partial<Invoice>;
  profile: CompanyProfileLike;
  language: Language;
  elements: FreeTemplateElement[];
  items: InvoiceItem[];
  pageNumber: number;
  pageCount: number;
}) {
  const format = template.paperFormat || 'A4';
  const paper = PAPER_FORMATS[format];
  return (
    <div
      data-invoice-page
      data-free-page
      data-paper-format={format}
      className="relative shrink-0 overflow-hidden bg-white shadow-2xl"
      style={{ width: paper.width * MM_TO_PX, height: paper.height * MM_TO_PX, minHeight: paper.height * MM_TO_PX, backgroundColor: template.canvasBackground || '#ffffff', fontFamily: `'${template.fontFamily || 'Inter'}', sans-serif` }}
    >
      {elements.filter((element) => element.visible).map((element) => (
        <div key={element.id} style={freeElementStyle(element)} data-free-element={element.id}>
          <FreeElementContent element={element} invoice={invoice} template={template} profile={profile} language={language} items={items} />
        </div>
      ))}
      {pageCount > 1 && <span className="absolute bottom-1 right-2 z-[1000] text-[8px] text-muted-foreground">Page {pageNumber}/{pageCount}</span>}
    </div>
  );
}

export default function FreeTemplateCanvas({ template, invoice, companyProfile, language = 'fr' }: {
  template: Partial<DocumentTemplate>;
  invoice: Partial<Invoice>;
  companyProfile?: CompanyProfileLike;
  language?: Language;
}) {
  const elements = normalizeFreeElements(template.canvasElements);
  const pages = paginateFreeItems(elements, invoice.items || [], template.paperFormat || 'A4');
  return (
    <div data-free-document data-canvas-version={FREE_CANVAS_VERSION} className="inline-flex flex-col gap-4">
      {pages.map((items, index) => <FreePage key={index} template={template} invoice={invoice} profile={companyProfile} language={language} elements={elements} items={items} pageNumber={index + 1} pageCount={pages.length} />)}
    </div>
  );
}
