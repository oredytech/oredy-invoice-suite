import { supabase } from '@/integrations/supabase/client';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Invoice } from '@/types/invoice';

export interface PDFUploadResult {
  url: string;
  fileName: string;
}

// Generate PDF blob from invoice element
export async function generatePDFBlob(
  element: HTMLElement,
  invoice: Partial<Invoice>
): Promise<Blob> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
  });

  const pdf = new jsPDF('p', 'mm', 'a4');
  pdf.addImage(
    canvas.toDataURL('image/png'),
    'PNG',
    0,
    0,
    210,
    (canvas.height * 210) / canvas.width
  );

  return pdf.output('blob');
}

// Upload PDF to cloud storage
export async function uploadPDFToCloud(
  pdfBlob: Blob,
  invoice: Partial<Invoice>,
  userId: string
): Promise<PDFUploadResult | null> {
  try {
    const fileName = `${invoice.documentType || 'document'}_${invoice.invoiceNumber}_${invoice.clientName || 'client'}_${Date.now()}.pdf`;
    const filePath = `${userId}/pdfs/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('user-assets')
      .upload(filePath, pdfBlob, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage
      .from('user-assets')
      .getPublicUrl(filePath);

    return {
      url: data.publicUrl,
      fileName,
    };
  } catch (error) {
    console.error('Error uploading PDF to cloud:', error);
    return null;
  }
}

// Get shareable link for an invoice
export function getShareableLink(pdfUrl: string): string {
  return pdfUrl;
}

// Create share message with download link
export function createShareMessage(
  invoice: Partial<Invoice>,
  downloadUrl?: string
): string {
  const baseMessage = `Bonjour ${invoice.clientName || 'Client'},

Document N° ${invoice.invoiceNumber}
Montant: ${(invoice.total || 0).toLocaleString()} ${invoice.currency || 'USD'}`;

  if (downloadUrl) {
    return `${baseMessage}

📥 Téléchargez votre document: ${downloadUrl}

Cordialement,
FACELECT - Facture Électronique
www.facelect.com`;
  }

  return `${baseMessage}

Consultez et téléchargez votre document sur FACELECT.

Cordialement,
FACELECT - Facture Électronique`;
}
