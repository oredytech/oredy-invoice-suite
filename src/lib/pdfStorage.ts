import { computeInvoiceBalance } from '@/lib/invoiceAdvance';
import { supabase } from '@/integrations/supabase/client';
import { Invoice } from '@/types/invoice';
import { generateOptimizedPDF } from './pdfGenerator';

export interface PDFUploadResult {
  url: string;
  fileName: string;
}

// Generate PDF blob from invoice element - now using optimized generator
export async function generatePDFBlob(
  element: HTMLElement,
  invoice: Partial<Invoice>
): Promise<Blob> {
  return generateOptimizedPDF(element, invoice, { quality: 'medium' });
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

    // Create a short-link entry (7-day expiry, auto-cleanup)
    let shortUrl = data.publicUrl;
    try {
      const { data: link, error: linkErr } = await supabase
        .from('pdf_links' as any)
        .insert({
          user_id: userId,
          invoice_id: invoice.id || null,
          file_path: filePath,
          file_url: data.publicUrl,
          recipient_email: (invoice as any).clientEmail || null,
          recipient_name: invoice.clientName || null,
          invoice_number: invoice.invoiceNumber || null,
          document_type: invoice.documentType || null,
          amount: invoice.total || null,
          currency: invoice.currency || null,
        })
        .select('token')
        .single();
      if (!linkErr && link) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        shortUrl = `${origin}/d/${(link as any).token}`;
      }
    } catch (e) {
      console.warn('Short link not created', e);
    }

    return {
      url: shortUrl,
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

Montant: ${(invoice.total || 0).toLocaleString()} ${invoice.currency || 'USD'}${advanceLine(invoice)}

Merci pour votre confiance.
${company}
www.facelect.com`;
  }

  return `Bonjour ${invoice.clientName || 'Client'},

Document N° ${invoice.invoiceNumber}
Montant: ${(invoice.total || 0).toLocaleString()} ${invoice.currency || 'USD'}${advanceLine(invoice)}

Cordialement,
${company}`;
}

// Create email subject
export function createEmailSubject(invoice: Partial<Invoice>): string {
  const docType = invoice.documentType === 'proforma' ? 'Facture Proforma' : 
                  invoice.documentType === 'recu' ? 'Reçu' : 'Facture';
  return `${docType} N° ${invoice.invoiceNumber} - FACELECT`;
}

function advanceLine(invoice: any): string {
  const b = computeInvoiceBalance(Number(invoice?.total || 0), invoice?.advanceAmount);
  if (b.advance <= 0) return '';
  const c = invoice?.currency || 'USD';
  return `\nAvance: ${b.advance.toLocaleString()} ${c}\nReste à payer: ${b.remaining.toLocaleString()} ${c}`;
}
