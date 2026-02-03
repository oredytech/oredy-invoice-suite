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
  downloadUrl?: string,
  companyName?: string
): string {
  const docType = invoice.documentType === 'proforma' ? 'facture proforma' : 
                  invoice.documentType === 'recu' ? 'reçu' : 'facture';
  const company = companyName || 'FACELECT';
  
  if (downloadUrl) {
    return `Bonjour ${invoice.clientName || 'Client'},

Veuillez télécharger votre ${docType} N° ${invoice.invoiceNumber} via ce lien:
📥 ${downloadUrl}

Montant: ${(invoice.total || 0).toLocaleString()} ${invoice.currency || 'USD'}

Merci pour votre confiance.
${company}
www.facelect.com`;
  }

  return `Bonjour ${invoice.clientName || 'Client'},

Document N° ${invoice.invoiceNumber}
Montant: ${(invoice.total || 0).toLocaleString()} ${invoice.currency || 'USD'}

Cordialement,
${company}`;
}

// Create email subject
export function createEmailSubject(invoice: Partial<Invoice>): string {
  const docType = invoice.documentType === 'proforma' ? 'Facture Proforma' : 
                  invoice.documentType === 'recu' ? 'Reçu' : 'Facture';
  return `${docType} N° ${invoice.invoiceNumber} - FACELECT`;
}
