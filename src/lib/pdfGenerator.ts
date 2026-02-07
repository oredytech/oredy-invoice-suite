import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Invoice } from '@/types/invoice';

export interface PDFGenerateOptions {
  quality?: 'low' | 'medium' | 'high';
  format?: 'a4' | 'letter';
}

const QUALITY_SETTINGS = {
  low: { scale: 1, imageQuality: 0.5, imageType: 'JPEG' as const },
  medium: { scale: 1.5, imageQuality: 0.7, imageType: 'JPEG' as const },
  high: { scale: 2, imageQuality: 0.85, imageType: 'JPEG' as const },
};

// A4 dimensions in mm
const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
const MARGIN_MM = 10;
const CONTENT_HEIGHT_MM = PAGE_HEIGHT_MM - (MARGIN_MM * 2);

export async function generateOptimizedPDF(
  element: HTMLElement,
  invoice: Partial<Invoice>,
  options: PDFGenerateOptions = {}
): Promise<Blob> {
  const { quality = 'medium', format = 'a4' } = options;
  const settings = QUALITY_SETTINGS[quality];
  
  // Clone element to avoid modifying the original
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.position = 'absolute';
  clone.style.left = '-9999px';
  clone.style.top = '0';
  clone.style.width = '794px'; // A4 width at 96dpi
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
      onclone: (clonedDoc) => {
        // Fix any mobile-specific styles
        const clonedElement = clonedDoc.body.querySelector('[data-pdf-content]') || clonedDoc.body.firstElementChild;
        if (clonedElement instanceof HTMLElement) {
          clonedElement.style.width = '794px';
          clonedElement.style.minHeight = 'auto';
        }
      }
    });

    // Create PDF with proper format
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: format === 'a4' ? 'a4' : 'letter',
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
