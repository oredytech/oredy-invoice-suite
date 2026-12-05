import type { DocumentTemplate, Invoice, Language, PaperFormat } from '@/types/invoice';
import { DOCUMENT_TYPE_LABELS, INVOICE_TRANSLATIONS, PAPER_FORMATS } from '@/types/invoice';
import { invoicePayment } from '@/lib/invoiceAdvance';

export const FREE_CANVAS_VERSION = 1;
export const MM_TO_PX = 3.78;

export type FreeElementKind = 'text' | 'image' | 'shape' | 'line' | 'field' | 'items';
export type FreeImageSource = 'custom' | 'logo' | 'signature' | 'stamp';
export type FreeField =
  | 'documentTitle' | 'documentNumber' | 'date' | 'client' | 'clientTax'
  | 'company' | 'companyAddress' | 'companyContact' | 'legal' | 'total'
  | 'advance' | 'balance' | 'paymentStatus' | 'paymentMethod' | 'notes' | 'footer';

export interface FreeTemplateElement {
  id: string;
  kind: FreeElementKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  content: string;
  field?: FreeField;
  imageSource?: FreeImageSource;
  src?: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';
  color: string;
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  opacity: number;
  objectFit: 'contain' | 'cover';
  locked: boolean;
  visible: boolean;
}

export type CompanyProfileLike = {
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
  bankDetails?: string | null;
  legalMentions?: string | null;
} | null | undefined;

export const FREE_FIELD_OPTIONS: { value: FreeField; label: string }[] = [
  { value: 'documentTitle', label: 'Type du document' },
  { value: 'documentNumber', label: 'Numéro du document' },
  { value: 'date', label: 'Date' },
  { value: 'client', label: 'Client' },
  { value: 'clientTax', label: 'N° fiscal du client' },
  { value: 'company', label: 'Nom de l’entreprise' },
  { value: 'companyAddress', label: 'Adresse de l’entreprise' },
  { value: 'companyContact', label: 'Contacts de l’entreprise' },
  { value: 'legal', label: 'Informations légales' },
  { value: 'total', label: 'Total' },
  { value: 'advance', label: 'Avance' },
  { value: 'balance', label: 'Reste à payer' },
  { value: 'paymentStatus', label: 'Statut du paiement' },
  { value: 'paymentMethod', label: 'Mode de paiement' },
  { value: 'notes', label: 'Notes' },
  { value: 'footer', label: 'Mention FACELECT' },
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const finite = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export function moveFreeElement(element: FreeTemplateElement, dx: number, dy: number): FreeTemplateElement {
  return {
    ...element,
    x: clamp(element.x + dx, -element.width + 2, 98),
    y: clamp(element.y + dy, -element.height + 2, 98),
  };
}

export function resizeFreeElement(element: FreeTemplateElement, width: number, height: number): FreeTemplateElement {
  const minHeight = element.kind === 'line' ? 0.35 : 2;
  return {
    ...element,
    width: clamp(width, 2, 100),
    height: clamp(height, minHeight, 100),
  };
}

export function normalizeFreeElements(input: unknown): FreeTemplateElement[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((raw, index) => {
    if (!raw || typeof raw !== 'object') return [];
    const value = raw as Partial<FreeTemplateElement>;
    if (!['text', 'image', 'shape', 'line', 'field', 'items'].includes(value.kind || '')) return [];
    const kind = value.kind as FreeElementKind;
    const width = clamp(finite(value.width, kind === 'shape' ? 30 : 24), 2, 100);
    const height = clamp(finite(value.height, 8), kind === 'line' ? 0.35 : 2, 100);
    return [{
      id: typeof value.id === 'string' && value.id ? value.id : `element-${index + 1}`,
      kind,
      name: typeof value.name === 'string' ? value.name.slice(0, 100) : `Élément ${index + 1}`,
      x: clamp(finite(value.x, 5), -width + 2, 98),
      y: clamp(finite(value.y, 5), -height + 2, 98),
      width,
      height,
      rotation: clamp(finite(value.rotation, 0), -180, 180),
      zIndex: Math.round(clamp(finite(value.zIndex, index + 1), 0, 999)),
      content: typeof value.content === 'string' ? value.content.slice(0, 10000) : '',
      field: FREE_FIELD_OPTIONS.some((option) => option.value === value.field) ? value.field : undefined,
      imageSource: ['custom', 'logo', 'signature', 'stamp'].includes(value.imageSource || '') ? value.imageSource : 'custom',
      src: typeof value.src === 'string' ? value.src : '',
      fontSize: clamp(finite(value.fontSize, 16), 6, 120),
      fontWeight: Math.round(clamp(finite(value.fontWeight, 400), 100, 900)),
      fontStyle: value.fontStyle === 'italic' ? 'italic' : 'normal',
      textAlign: ['left', 'center', 'right'].includes(value.textAlign || '') ? value.textAlign as 'left' | 'center' | 'right' : 'left',
      color: typeof value.color === 'string' ? value.color : '#1f2937',
      backgroundColor: typeof value.backgroundColor === 'string' ? value.backgroundColor : 'transparent',
      borderColor: typeof value.borderColor === 'string' ? value.borderColor : 'transparent',
      borderWidth: clamp(finite(value.borderWidth, 0), 0, 20),
      borderRadius: clamp(finite(value.borderRadius, 0), 0, 100),
      opacity: clamp(finite(value.opacity, 100), 1, 100),
      objectFit: value.objectFit === 'cover' ? 'cover' : 'contain',
      locked: value.locked === true,
      visible: value.visible !== false,
    } satisfies FreeTemplateElement];
  });
}

export function createFreeElement(kind: FreeElementKind, zIndex: number, overrides: Partial<FreeTemplateElement> = {}): FreeTemplateElement {
  const base: FreeTemplateElement = {
    id: crypto.randomUUID(),
    kind,
    name: kind === 'text' ? 'Texte' : kind === 'image' ? 'Image' : kind === 'shape' ? 'Forme' : kind === 'line' ? 'Ligne' : kind === 'items' ? 'Articles' : 'Champ dynamique',
    x: 30,
    y: 35,
    width: kind === 'shape' ? 28 : kind === 'line' ? 40 : kind === 'items' ? 80 : 40,
    height: kind === 'line' ? 0.5 : kind === 'shape' || kind === 'image' ? 18 : kind === 'items' ? 28 : 8,
    rotation: 0,
    zIndex,
    content: kind === 'text' ? 'Votre texte' : '',
    field: kind === 'field' ? 'company' : undefined,
    imageSource: kind === 'image' ? 'custom' : undefined,
    fontSize: 16,
    fontWeight: 400,
    fontStyle: 'normal',
    textAlign: 'left',
    color: '#1f2937',
    backgroundColor: kind === 'shape' ? '#10B981' : 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: kind === 'shape' ? 8 : 0,
    opacity: 100,
    objectFit: 'contain',
    locked: false,
    visible: true,
  };
  return normalizeFreeElements([{ ...base, ...overrides, id: base.id }])[0];
}

export function createStarterFreeElements(template: Partial<DocumentTemplate>): FreeTemplateElement[] {
  const primary = template.primaryColor || '#10B981';
  const secondary = template.secondaryColor || '#0EA5E9';
  const elements = [
    createFreeElement('shape', 1, { name: 'Bandeau', x: 0, y: 0, width: 100, height: 15, backgroundColor: primary, borderRadius: 0 }),
    createFreeElement('image', 2, { name: 'Logo', imageSource: 'logo', x: 6, y: 3, width: 13, height: 9 }),
    createFreeElement('field', 3, { name: 'Entreprise', field: 'company', content: template.headerTitle || '', x: 22, y: 4, width: 48, height: 7, fontSize: 28, fontWeight: 800, color: '#ffffff' }),
    createFreeElement('field', 4, { name: 'Titre', field: 'documentTitle', x: 6, y: 20, width: 52, height: 8, fontSize: 36, fontWeight: 900, color: primary }),
    createFreeElement('field', 5, { name: 'Numéro et date', field: 'documentNumber', x: 62, y: 21, width: 32, height: 5, textAlign: 'right', color: '#6b7280' }),
    createFreeElement('field', 6, { name: 'Client', field: 'client', x: 6, y: 31, width: 40, height: 8, fontSize: 18, fontWeight: 700 }),
    createFreeElement('items', 7, { name: 'Articles', x: 6, y: 42, width: 88, height: 28, backgroundColor: secondary }),
    createFreeElement('field', 8, { name: 'Total', field: 'total', x: 55, y: 73, width: 39, height: 6, fontSize: 20, fontWeight: 800, textAlign: 'right', color: primary }),
    createFreeElement('field', 9, { name: 'Notes', field: 'notes', x: 6, y: 74, width: 43, height: 9, fontSize: 12, color: '#6b7280' }),
    createFreeElement('image', 10, { name: 'Signature', imageSource: 'signature', x: 70, y: 82, width: 22, height: 9 }),
    createFreeElement('field', 11, { name: 'Pied de page', field: 'footer', x: 5, y: 95, width: 90, height: 3, fontSize: 9, textAlign: 'center', color: '#6b7280' }),
  ];
  return elements;
}

export function invoiceTotal(invoice: Partial<Invoice>): number {
  return (invoice.items || []).reduce((sum, item) => sum + (item.priceHT || 0) * (item.quantity ?? 1), 0);
}

export function resolveFreeField(
  field: FreeField | undefined,
  invoice: Partial<Invoice>,
  template: Partial<DocumentTemplate>,
  profile: CompanyProfileLike,
  language: Language = 'fr',
): string {
  if (!field) return '';
  const total = invoiceTotal(invoice);
  const payment = invoicePayment(total, invoice.advanceAmount || 0, invoice.paymentStatus || 'unpaid');
  const currency = invoice.currency || 'USD';
  const amount = (value: number) => `${value.toLocaleString(language === 'en' ? 'en-US' : 'fr-FR')} ${currency}`;
  const t = INVOICE_TRANSLATIONS[language] || INVOICE_TRANSLATIONS.fr;
  const address = [profile?.companyAddress, profile?.companyCity, profile?.companyPostalCode, profile?.companyCountry].filter(Boolean).join(', ');
  const legal = [profile?.legalForm, profile?.rccm && `RCCM ${profile.rccm}`, profile?.idNat && `ID Nat. ${profile.idNat}`, profile?.taxNumber && `NIF ${profile.taxNumber}`, profile?.vatNumber && `TVA ${profile.vatNumber}`].filter(Boolean).join(' · ');
  const docType = invoice.documentType || template.documentType || 'facture';
  const labels = DOCUMENT_TYPE_LABELS[docType];
  switch (field) {
    case 'documentTitle': return (labels?.[language === 'sw' ? 'en' : language] || labels?.fr || docType).toUpperCase();
    case 'documentNumber': return `N° ${invoice.invoiceNumber || '000001'}\n${invoice.date ? new Date(`${invoice.date}`.slice(0, 10)).toLocaleDateString(language === 'en' ? 'en-US' : 'fr-FR') : ''}`;
    case 'date': return invoice.date ? new Date(`${invoice.date}`.slice(0, 10)).toLocaleDateString(language === 'en' ? 'en-US' : 'fr-FR') : '';
    case 'client': return `${t.client}\n${invoice.clientName || '-'}`;
    case 'clientTax': return invoice.clientTVA || '-';
    case 'company': return template.headerTitle || profile?.companyName || 'FACELECT';
    case 'companyAddress': return address;
    case 'companyContact': return [template.footerPhone || profile?.companyPhone, template.footerEmail || profile?.companyEmail, template.footerWebsite || profile?.companyWebsite].filter(Boolean).join(' · ');
    case 'legal': return [legal, profile?.legalMentions].filter(Boolean).join('\n');
    case 'total': return `${t.total} : ${amount(total)}`;
    case 'advance': return `${t.advance} : ${amount(payment.advance)}`;
    case 'balance': return `${t.balanceDue} : ${amount(payment.remaining)}`;
    case 'paymentStatus': return invoice.paymentStatus === 'paid' ? t.paid : payment.advance > 0 ? t.partial : t.unpaid;
    case 'paymentMethod': return `${t.paymentMethod} : ${invoice.paymentMethod || '-'}`;
    case 'notes': return invoice.note || '';
    case 'footer': return 'Créé avec FACELECT · facelect.com';
    default: return '';
  }
}

export function resolveImageSource(element: FreeTemplateElement, template: Partial<DocumentTemplate>, fallbacks: { logo?: string; signature?: string } = {}): string {
  if (element.imageSource === 'logo') return template.logoUrl || fallbacks.logo || '';
  if (element.imageSource === 'signature') return template.signatureUrl || fallbacks.signature || '';
  if (element.imageSource === 'stamp') return template.stampUrl || '';
  return element.src || '';
}

export function freePageCapacity(element: FreeTemplateElement, paperFormat: PaperFormat): number {
  const pageHeight = PAPER_FORMATS[paperFormat].height * MM_TO_PX;
  const boxHeight = pageHeight * element.height / 100;
  const rowHeight = Math.max(26, element.fontSize * 2.4);
  return Math.max(1, Math.floor((boxHeight - rowHeight) / rowHeight));
}

export function paginateFreeItems(elements: FreeTemplateElement[], items: Invoice['items'], paperFormat: PaperFormat): Invoice['items'][] {
  const tables = elements.filter((element) => element.kind === 'items' && element.visible);
  if (!tables.length || items.length === 0) return [items];
  const capacity = Math.min(...tables.map((element) => freePageCapacity(element, paperFormat)));
  const pages: Invoice['items'][] = [];
  for (let index = 0; index < items.length; index += capacity) pages.push(items.slice(index, index + capacity));
  return pages.length ? pages : [[]];
}
