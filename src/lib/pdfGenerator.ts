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

const MARGIN_MM = 10;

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
  const CONTENT_HEIGHT_MM = PAGE_HEIGHT_MM - (MARGIN_MM * 2);
  
  // Clone element to avoid modifying the original
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.position = 'absolute';
  clone.style.left = '-9999px';
  clone.style.top = '0';
  clone.style.width = `${Math.round(PAGE_WIDTH_MM * 3.78)}px`;
  clone.style.transform = 'none';
  clone.style.overflow = 'visible';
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

    // Calculate dimensions
    const pdfWidth = PAGE_WIDTH_MM - (MARGIN_MM * 2);
    const canvasAspectRatio = canvas.height / canvas.width;
    const totalHeightMM = pdfWidth * canvasAspectRatio;
    
    // Handle multi-page documents
    const totalPages = Math.ceil(totalHeightMM / CONTENT_HEIGHT_MM);
    
    if (totalPages === 1) {
      // Single page - fit content
      const imageData = canvas.toDataURL(`image/${settings.imageType}`, settings.imageQuality);
      pdf.addImage(
        imageData,
        settings.imageType,
        MARGIN_MM,
        MARGIN_MM,
        pdfWidth,
        totalHeightMM
      );
    } else {
      // Multi-page document - split canvas
      const sourceHeight = canvas.height / totalPages;
      
      for (let page = 0; page < totalPages; page++) {
        if (page > 0) {
          pdf.addPage();
        }

        // Create page canvas
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = Math.min(sourceHeight, canvas.height - (page * sourceHeight));
        
        const ctx = pageCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          ctx.drawImage(
            canvas,
            0, page * sourceHeight,
            canvas.width, pageCanvas.height,
            0, 0,
            pageCanvas.width, pageCanvas.height
          );
        }

        const pageImageData = pageCanvas.toDataURL(`image/${settings.imageType}`, settings.imageQuality);
        const pageHeightMM = (pageCanvas.height / canvas.width) * pdfWidth;
        
        pdf.addImage(
          pageImageData,
          settings.imageType,
          MARGIN_MM,
          MARGIN_MM,
          pdfWidth,
          pageHeightMM
        );
      }
    }

    return pdf.output('blob');
  } finally {
    // Cleanup
    document.body.removeChild(clone);
  }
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
