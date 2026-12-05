import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Invoice, PaperFormat, PAPER_FORMATS } from '@/types/invoice';
import { planPages, PlannedPage } from './pdfPagination';

export interface PDFGenerateOptions {
  quality?: 'low' | 'medium' | 'high';
  format?: 'a4' | 'letter';
  paperFormat?: PaperFormat;
}

const QUALITY_SETTINGS = {
  low: { scale: 1, imageQuality: 0.6, imageType: 'JPEG' as const },
  medium: { scale: 1.5, imageQuality: 0.8, imageType: 'JPEG' as const },
  high: { scale: 2, imageQuality: 0.88, imageType: 'JPEG' as const },
};

const MM_TO_PX = 3.78;
/** Smallest even reduction allowed to keep a nearly-full invoice on one page. */
const MIN_SINGLE_PAGE_SCALE = 0.75;
/** Smallest reduction used for a page that still overflows after splitting. */
const MIN_OVERFLOW_SCALE = 0.7;
const SCALE_STEP = 0.05;
/** Sub-pixel tolerance when checking if content fits. */
const FIT_TOLERANCE_PX = 2;

/**
 * Builds a PDF that respects the document template:
 * - a document that fits one page stays on one page, never stretched;
 * - long item tables create new pages that repeat the header, the table
 *   header and the footer; totals, notes and signature stay on the last page;
 * - logos, stamps and watermarks keep their proportions;
 * - the paper format is read from the rendered template.
 */
export async function generateOptimizedPDF(
  element: HTMLElement,
  invoice: Partial<Invoice>,
  options: PDFGenerateOptions = {}
): Promise<Blob> {
  const { quality = 'medium' } = options;
  const settings = QUALITY_SETTINGS[quality];
  const freeDocument = (element.matches('[data-free-document]') ? element : element.querySelector('[data-free-document]')) as HTMLElement | null;
  if (freeDocument) return generateFreeCanvasPDF(freeDocument, settings, options.paperFormat);

  const source =
    (element.matches('[data-invoice-page]') ? element : element.querySelector('[data-invoice-page]')) as HTMLElement | null
    ?? element;

  const formatAttr = source.getAttribute('data-paper-format') as PaperFormat | null;
  const paperFormat: PaperFormat =
    (formatAttr && PAPER_FORMATS[formatAttr] ? formatAttr : null) || options.paperFormat || 'A4';
  const paper = PAPER_FORMATS[paperFormat] || PAPER_FORMATS.A4;
  const isThermal = paperFormat === 'THERMAL_80' || paperFormat === 'THERMAL_57';

  const pageWidthPx = Math.round(paper.width * MM_TO_PX);
  const pageHeightPx = Math.round(paper.height * MM_TO_PX);

  // Off-screen stage so nothing is scaled/transformed by the app layout.
  const stage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  Object.assign(stage.style, {
    position: 'fixed',
    left: '-20000px',
    top: '0',
    width: `${pageWidthPx}px`,
    pointerEvents: 'none',
    zIndex: '-1',
  } as CSSStyleDeclaration);
  document.body.appendChild(stage);

  try {
    const base = source.cloneNode(true) as HTMLElement;
    prepareRoot(base, pageWidthPx);
    stage.appendChild(base);

    try { await (document as any).fonts?.ready; } catch { /* ignore */ }
    await waitForImages(base);
    keepImageProportions(base);

    const pdf = new jsPDF({
      orientation: paper.height >= paper.width ? 'portrait' : 'landscape',
      unit: 'mm',
      format: [paper.width, paper.height],
      compress: true,
    });

    // Thermal rolls: one continuous page whose length follows the content.
    if (isThermal) {
      const page = buildPage(base, { start: 0, end: countRows(base), first: true, last: true, overflow: false }, 1, 1);
      stage.appendChild(page);
      const naturalH = naturalHeight(page);
      const heightPx = Math.max(naturalH, 1);
      const heightMM = heightPx / MM_TO_PX;
      const rollPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [paper.width, Math.max(heightMM, 40)], compress: true });
      fixHeight(page, heightPx);
      const canvas = await capture(page, pageWidthPx, heightPx, settings.scale);
      rollPdf.addImage(canvas.toDataURL('image/jpeg', settings.imageQuality), 'JPEG', 0, 0, paper.width, heightMM);
      return rollPdf.output('blob');
    }

    const rowCount = countRows(base);
    stage.removeChild(base);

    // 1) Try to keep everything on one page (normal, then tighter spacing,
    //    then a slightly smaller rendering that still fills the whole page).
    const singleDef: PlannedPage = { start: 0, end: rowCount, first: true, last: true, overflow: false };
    const single = buildPage(base, singleDef, 1, 1);
    stage.appendChild(single);
    let singleScale = fitScale(single, pageWidthPx, pageHeightPx, 1);
    if (singleScale === null) {
      applyCompactSpacing(single);
      singleScale = fitScale(single, pageWidthPx, pageHeightPx, MIN_SINGLE_PAGE_SCALE);
    }
    if (singleScale !== null) {
      await drawPage(pdf, single, singleScale, pageWidthPx, pageHeightPx, paper.width, paper.height, settings);
      return pdf.output('blob');
    }
    stage.removeChild(single);

    // 2) Several pages: split only the item rows, same template on each page
    //    (same tighter spacing on every page so they all look alike).
    applyCompactSpacing(base);
    const measureCache = new Map<string, boolean>();
    const fits = (start: number, end: number, first: boolean, last: boolean) => {
      const key = `${start}-${end}-${first}-${last}`;
      const cached = measureCache.get(key);
      if (cached !== undefined) return cached;
      const page = buildPage(base, { start, end, first, last, overflow: false }, 1, 2);
      stage.appendChild(page);
      const ok = naturalHeight(page) <= pageHeightPx + FIT_TOLERANCE_PX;
      stage.removeChild(page);
      measureCache.set(key, ok);
      return ok;
    };

    const plan = planPages(rowCount, fits);
    for (let i = 0; i < plan.length; i++) {
      const page = buildPage(base, plan[i], i + 1, plan.length);
      stage.appendChild(page);
      await waitForImages(page);
      let scale = fitScale(page, pageWidthPx, pageHeightPx, 1);
      if (scale === null) {
        applyCompactSpacing(page);
        scale = fitScale(page, pageWidthPx, pageHeightPx, MIN_OVERFLOW_SCALE) ?? MIN_OVERFLOW_SCALE;
      }
      if (i > 0) pdf.addPage([paper.width, paper.height], paper.height >= paper.width ? 'portrait' : 'landscape');
      await drawPage(pdf, page, scale, pageWidthPx, pageHeightPx, paper.width, paper.height, settings);
      stage.removeChild(page);
    }
    return pdf.output('blob');
  } finally {
    document.body.removeChild(stage);
  }
}

async function generateFreeCanvasPDF(
  documentRoot: HTMLElement,
  settings: typeof QUALITY_SETTINGS[keyof typeof QUALITY_SETTINGS],
  fallbackFormat?: PaperFormat,
): Promise<Blob> {
  const pages = Array.from(documentRoot.querySelectorAll<HTMLElement>('[data-free-page]'));
  if (!pages.length) throw new Error('Aucune page libre à exporter');
  const formatAttr = pages[0].getAttribute('data-paper-format') as PaperFormat | null;
  const paperFormat = (formatAttr && PAPER_FORMATS[formatAttr] ? formatAttr : null) || fallbackFormat || 'A4';
  const paper = PAPER_FORMATS[paperFormat];
  const widthPx = Math.round(paper.width * MM_TO_PX);
  const heightPx = Math.round(paper.height * MM_TO_PX);
  const stage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  Object.assign(stage.style, { position: 'fixed', left: '-20000px', top: '0', width: `${widthPx}px`, pointerEvents: 'none', zIndex: '-1' } as CSSStyleDeclaration);
  document.body.appendChild(stage);
  try {
    const pdf = new jsPDF({ orientation: paper.height >= paper.width ? 'portrait' : 'landscape', unit: 'mm', format: [paper.width, paper.height], compress: true });
    for (let index = 0; index < pages.length; index++) {
      const page = pages[index].cloneNode(true) as HTMLElement;
      prepareRoot(page, widthPx);
      fixHeight(page, heightPx);
      stage.appendChild(page);
      await waitForImages(page);
      keepImageProportions(page);
      if (index > 0) pdf.addPage([paper.width, paper.height], paper.height >= paper.width ? 'portrait' : 'landscape');
      const canvas = await capture(page, widthPx, heightPx, settings.scale);
      pdf.addImage(canvas.toDataURL('image/jpeg', settings.imageQuality), 'JPEG', 0, 0, paper.width, paper.height);
      stage.removeChild(page);
    }
    return pdf.output('blob');
  } finally {
    document.body.removeChild(stage);
  }
}

function prepareRoot(root: HTMLElement, widthPx: number) {
  root.style.width = `${widthPx}px`;
  root.style.maxWidth = `${widthPx}px`;
  root.style.transform = 'none';
  root.style.margin = '0';
  root.style.boxShadow = 'none';
  root.style.borderRadius = '0';
  root.querySelectorAll<HTMLElement>('*').forEach((node) => {
    node.style.boxShadow = 'none';
  });
}

function countRows(root: HTMLElement) {
  return root.querySelectorAll('[data-pdf-item-row]').length;
}

/** Clone the full template and keep only what belongs to this page. */
function buildPage(base: HTMLElement, def: PlannedPage, pageNumber: number, pageCount: number): HTMLElement {
  const page = base.cloneNode(true) as HTMLElement;
  const rows = Array.from(page.querySelectorAll<HTMLElement>('[data-pdf-item-row]'));
  rows.forEach((row, idx) => {
    if (idx < def.start || idx >= def.end) row.remove();
  });
  if (!def.first) {
    page.querySelectorAll('[data-pdf-first-only]').forEach((n) => n.remove());
    page.querySelectorAll<HTMLElement>('[data-pdf-not-first]').forEach((n) => { n.style.display = 'flex'; });
  }
  if (!def.last) {
    page.querySelectorAll('[data-pdf-last-only]').forEach((n) => n.remove());
    page.querySelectorAll<HTMLElement>('[data-pdf-continued]').forEach((n) => { n.style.display = ''; });
  }
  if (pageCount > 1) {
    page.querySelectorAll<HTMLElement>('[data-pdf-page-label]').forEach((n) => {
      n.textContent = ` · Page ${pageNumber}/${pageCount}`;
    });
  }
  return page;
}

/** Height of the page content without the paper min-height. */
function naturalHeight(page: HTMLElement): number {
  const prevMin = page.style.minHeight;
  const prevH = page.style.height;
  page.style.minHeight = '0px';
  page.style.height = 'auto';
  const h = Math.ceil(page.scrollHeight);
  page.style.minHeight = prevMin;
  page.style.height = prevH;
  return h;
}

function fixHeight(page: HTMLElement, heightPx: number) {
  page.style.minHeight = `${heightPx}px`;
  page.style.height = `${heightPx}px`;
  page.style.overflow = 'hidden';
}

/** Tighter vertical spacing (only spacing, never font sizes or proportions). */
function applyCompactSpacing(page: HTMLElement) {
  page.querySelectorAll<HTMLElement>('[data-pdf-compact="pad"]').forEach((n) => {
    n.style.paddingTop = '8px';
    n.style.paddingBottom = '8px';
  });
  page.querySelectorAll<HTMLElement>('[data-pdf-compact="mb"]').forEach((n) => {
    n.style.marginBottom = '10px';
  });
}

/** Lay the page out at a given rendering scale (1 = normal size). */
function setRenderScale(page: HTMLElement, pageWidthPx: number, scale: number) {
  const w = Math.round(pageWidthPx / scale);
  page.style.width = `${w}px`;
  page.style.maxWidth = `${w}px`;
  return w;
}

/**
 * Returns the largest rendering scale (<= 1, >= minScale) at which the page
 * content fits the paper height, or null. A smaller scale renders the template
 * wider and then reduces it evenly: proportions are kept and the page is still
 * filled edge to edge.
 */
function fitScale(page: HTMLElement, pageWidthPx: number, pageHeightPx: number, minScale: number): number | null {
  for (let scale = 1; scale >= minScale - 1e-6; scale = Math.round((scale - SCALE_STEP) * 100) / 100) {
    setRenderScale(page, pageWidthPx, scale);
    if (naturalHeight(page) <= pageHeightPx / scale + FIT_TOLERANCE_PX) return scale;
  }
  setRenderScale(page, pageWidthPx, 1);
  return null;
}

async function drawPage(
  pdf: jsPDF,
  page: HTMLElement,
  scale: number,
  pageWidthPx: number,
  pageHeightPx: number,
  pageWidthMM: number,
  pageHeightMM: number,
  settings: typeof QUALITY_SETTINGS[keyof typeof QUALITY_SETTINGS],
) {
  const w = setRenderScale(page, pageWidthPx, scale);
  const pageH = Math.round(pageHeightPx / scale);
  const naturalH = naturalHeight(page);
  if (naturalH <= pageH + FIT_TOLERANCE_PX) {
    // Exact paper proportions: footer sits at the bottom, nothing is stretched.
    fixHeight(page, pageH);
    const canvas = await capture(page, w, pageH, settings.scale * scale);
    pdf.addImage(canvas.toDataURL('image/jpeg', settings.imageQuality), 'JPEG', 0, 0, pageWidthMM, pageHeightMM);
    return;
  }
  // Last resort (a single row taller than a page): reduce evenly, centred.
  fixHeight(page, naturalH);
  const canvas = await capture(page, w, naturalH, settings.scale * scale);
  const ratio = pageH / naturalH;
  const drawW = pageWidthMM * ratio;
  pdf.addImage(canvas.toDataURL('image/jpeg', settings.imageQuality), 'JPEG', (pageWidthMM - drawW) / 2, 0, drawW, pageHeightMM);
}

function capture(page: HTMLElement, widthPx: number, heightPx: number, scale: number) {
  return html2canvas(page, {
    scale,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#ffffff',
    logging: false,
    imageTimeout: 15000,
    width: widthPx,
    height: heightPx,
    windowWidth: widthPx,
    windowHeight: heightPx,
    scrollX: 0,
    scrollY: 0,
  });
}

/**
 * html2canvas ignores `object-fit: contain`, which stretches non-square logos
 * and stamps. Resize each image to its real proportions inside the same box.
 */
function keepImageProportions(root: HTMLElement) {
  root.querySelectorAll('img').forEach((img) => {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return;
    const fit = getComputedStyle(img).objectFit;
    if (fit !== 'contain' && fit !== 'scale-down') return;
    const boxW = img.offsetWidth;
    const boxH = img.offsetHeight;
    if (!boxW || !boxH) return;
    const r = Math.min(boxW / nw, boxH / nh);
    const w = Math.max(1, Math.round(nw * r));
    const h = Math.max(1, Math.round(nh * r));
    if (Math.abs(w - boxW) < 1 && Math.abs(h - boxH) < 1) return;
    const cs = getComputedStyle(img);
    const ml = parseFloat(cs.marginLeft) || 0;
    const mt = parseFloat(cs.marginTop) || 0;
    img.style.width = `${w}px`;
    img.style.height = `${h}px`;
    img.style.maxWidth = 'none';
    img.style.marginLeft = `${ml + (boxW - w) / 2}px`;
    img.style.marginRight = `${(parseFloat(cs.marginRight) || 0) + (boxW - w) / 2}px`;
    img.style.marginTop = `${mt + (boxH - h) / 2}px`;
    img.style.marginBottom = `${(parseFloat(cs.marginBottom) || 0) + (boxH - h) / 2}px`;
  });
}

async function waitForImages(element: HTMLElement): Promise<void> {
  const images = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 5000);
      });
    })
  );
}

// Legacy export for backwards compatibility
export async function generatePDFBlob(
  element: HTMLElement,
  invoice: Partial<Invoice>
): Promise<Blob> {
  return generateOptimizedPDF(element, invoice, { quality: 'medium' });
}
