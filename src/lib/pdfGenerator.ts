import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Invoice, PaperFormat, PAPER_FORMATS } from '@/types/invoice';

export interface PDFGenerateOptions {
  quality?: 'low' | 'medium' | 'high';
  format?: 'a4' | 'letter';
  paperFormat?: PaperFormat;
}

const QUALITY_SETTINGS = {
  low: { scale: 1, imageQuality: 0.5, imageType: 'JPEG' as const },
  medium: { scale: 1.5, imageQuality: 0.7, imageType: 'JPEG' as const },
  high: { scale: 2, imageQuality: 0.85, imageType: 'JPEG' as const },
};

const SINGLE_PAGE_TOLERANCE = 1.08;

export async function generateOptimizedPDF(
  element: HTMLElement,
  invoice: Partial<Invoice>,
  options: PDFGenerateOptions = {}
): Promise<Blob> {
  const { quality = 'medium', paperFormat } = options;
  const settings = QUALITY_SETTINGS[quality];
  
  // Use paper format dimensions if provided
  const paper = paperFormat ? PAPER_FORMATS[paperFormat] : null;
  const PAGE_WIDTH_MM = paper?.width || 210;
  const PAGE_HEIGHT_MM = paper?.height || 297;
  
  // Clone element to avoid modifying the original
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.position = 'absolute';
  clone.style.left = '-9999px';
  clone.style.top = '0';
  clone.style.width = `${Math.round(PAGE_WIDTH_MM * 3.78)}px`;
  clone.style.transform = 'none';
  clone.style.overflow = 'visible';
  clone.style.boxShadow = 'none';
  clone.querySelectorAll('*').forEach((node) => {
    (node as HTMLElement).style.boxShadow = 'none';
  });
  document.body.appendChild(clone);

  try {
    // Wait for images to load
    await waitForImages(clone);

    // Generate canvas with optimized settings
    const canvas = await html2canvas(clone, {
      scale: settings.scale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      logging: false,
      imageTimeout: 15000,
      width: Math.round(PAGE_WIDTH_MM * 3.78),
      windowWidth: Math.round(PAGE_WIDTH_MM * 3.78),
    });

    // Create PDF with proper format
    const pdf = new jsPDF({
      orientation: PAGE_HEIGHT_MM >= PAGE_WIDTH_MM ? 'portrait' : 'landscape',
      unit: 'mm',
      format: [PAGE_WIDTH_MM, PAGE_HEIGHT_MM],
      compress: true,
    });

    // Calculate dimensions. InvoicePreview is already sized like the selected
    // paper, so render edge-to-edge and only paginate when content truly exceeds
    // the page.
    const pdfWidth = PAGE_WIDTH_MM;
    const canvasAspectRatio = canvas.height / canvas.width;
    const totalHeightMM = pdfWidth * canvasAspectRatio;
    const itemCount = invoice.items?.length || 0;
    const imageData = canvas.toDataURL(`image/${settings.imageType}`, settings.imageQuality);
    
    // Single page: slightly compress short documents instead of creating a
    // second page for shadows/rounding/sub-pixel overflow.
    const shortDocumentOverflow = itemCount <= 8 && totalHeightMM <= PAGE_HEIGHT_MM * 1.35;
    if (totalHeightMM <= PAGE_HEIGHT_MM * SINGLE_PAGE_TOLERANCE || shortDocumentOverflow) {
      pdf.addImage(
        imageData,
        settings.imageType,
        0,
        0,
        pdfWidth,
        Math.min(totalHeightMM, PAGE_HEIGHT_MM)
      );
    } else {
      addCanvasByPageHeight(pdf, canvas, settings, PAGE_WIDTH_MM, PAGE_HEIGHT_MM, clone);
    }

    return pdf.output('blob');
  } finally {
    // Cleanup
    document.body.removeChild(clone);
  }
}

function addCanvasByPageHeight(
  pdf: jsPDF,
  canvas: HTMLCanvasElement,
  settings: typeof QUALITY_SETTINGS[keyof typeof QUALITY_SETTINGS],
  pageWidthMM: number,
  pageHeightMM: number,
  sourceElement?: HTMLElement
) {
  const pageHeightPx = Math.floor((pageHeightMM / pageWidthMM) * canvas.width);
  const avoidRanges = getAvoidRanges(sourceElement, canvas.width);

  for (let page = 0, sourceY = 0; sourceY < canvas.height; page++) {
    if (page > 0) pdf.addPage();
    let sliceHeight = Math.min(pageHeightPx, canvas.height - sourceY);
    const naturalBreak = sourceY + sliceHeight;
    const blockingRange = avoidRanges.find(({ top, bottom }) => naturalBreak > top && naturalBreak < bottom);
    if (blockingRange && blockingRange.top - sourceY > pageHeightPx * 0.35) {
      sliceHeight = Math.max(1, Math.floor(blockingRange.top - sourceY - 2));
    }
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;

    const ctx = pageCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(canvas, 0, sourceY, canvas.width, sliceHeight, 0, 0, pageCanvas.width, sliceHeight);
    }

    const pageHeight = (sliceHeight / canvas.width) * pageWidthMM;
    const pageImage = pageCanvas.toDataURL(`image/${settings.imageType}`, settings.imageQuality);
    pdf.addImage(pageImage, settings.imageType, 0, 0, pageWidthMM, pageHeight);
    sourceY += sliceHeight;
  }
}

function getAvoidRanges(element: HTMLElement | undefined, canvasWidth: number) {
  if (!element) return [];
  const rootRect = element.getBoundingClientRect();
  const scale = canvasWidth / Math.max(1, element.scrollWidth || rootRect.width);
  const avoidNodes = Array.from(element.querySelectorAll('tr, thead, tfoot, [data-pdf-avoid]')) as HTMLElement[];
  return avoidNodes
    .map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        top: Math.max(0, Math.floor((rect.top - rootRect.top) * scale)),
        bottom: Math.max(0, Math.ceil((rect.bottom - rootRect.top) * scale)),
      };
    })
    .filter(({ bottom, top }) => bottom > top + 8)
    .sort((a, b) => a.top - b.top);
}

async function waitForImages(element: HTMLElement): Promise<void> {
  const images = element.querySelectorAll('img');
  const promises = Array.from(images).map(img => {
    if (img.complete) return Promise.resolve();
    return new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve(); // Continue even if image fails
      // Timeout after 5 seconds
      setTimeout(resolve, 5000);
    });
  });
  await Promise.all(promises);
}

// Legacy export for backwards compatibility
export async function generatePDFBlob(
  element: HTMLElement,
  invoice: Partial<Invoice>
): Promise<Blob> {
  return generateOptimizedPDF(element, invoice, { quality: 'medium' });
}
