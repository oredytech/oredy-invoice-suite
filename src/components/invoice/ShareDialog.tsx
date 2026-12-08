import { EmojiIcon } from '@/components/common/EmojiIcon';
import { amountDue as computeAmountDue } from '@/lib/invoiceAdvance';
import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Mail, Send, Phone, Download, Link2, Copy, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { Invoice } from '@/types/invoice';
import { DocumentTemplate } from '@/types/invoice';
import {
  generatePDFBlob,
  uploadPDFToCloud,
  createShareMessage,
  createEmailSubject,
} from '@/lib/pdfStorage';
import { savePDFLocally, getLocalFSSettings } from '@/lib/localFileSystem';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import InvoicePreview from './InvoicePreview';
import { enqueueShare, ShareChannel } from '@/lib/shareQueue';
import { createPaymentRequest, buildPaymentUrl } from '@/lib/shwary';

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Partial<Invoice>;
  template: DocumentTemplate | null;
}

export default function ShareDialog({
  open,
  onOpenChange,
  invoice,
  template,
}: ShareDialogProps) {
  const { user } = useOfflineAuth();
  const { profile } = useOfflineProfile();
  const previewRef = useRef<HTMLDivElement>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [autoEmail, setAutoEmail] = useState<boolean>(((invoice as any).autoEmailOnPayment ?? (invoice as any).auto_email_on_payment ?? true));

  const toggleAutoEmail = async (val: boolean) => {
    setAutoEmail(val);
    if (!invoice.id) return;
    try {
      await supabase.from('invoices').update({ auto_email_on_payment: val }).eq('id', invoice.id);
      toast.success(val ? 'Email auto activé' : 'Email auto désactivé');
    } catch (e) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Generate PDF and upload when dialog opens
  useEffect(() => {
    if (open && !pdfUrl && user && isOnline) {
      generateAndUpload();
    }
  }, [open, user, isOnline]);

  const generateAndUpload = async () => {
    if (!previewRef.current || !user) return;

    setGenerating(true);
    try {
      // Wait for preview to render
      await new Promise((resolve) => setTimeout(resolve, 200));

      const pdfBlob = await generatePDFBlob(previewRef.current, invoice);

      // Save locally if enabled
      const localSettings = await getLocalFSSettings();
      if (localSettings.enabled) {
        const fileName = `${invoice.documentType || 'document'}_${invoice.invoiceNumber}_${invoice.clientName || 'client'}.pdf`;
        await savePDFLocally(pdfBlob, fileName, invoice.id);
      }

      // Upload to cloud
      const result = await uploadPDFToCloud(pdfBlob, invoice, user.id);
      if (result) {
        setPdfUrl(result.url);
        toast.success('PDF prêt à partager');
      }

      // Create Shwary payment link if merchant configured & balance > 0
      try {
        const merchantId = (profile as any)?.payoutPhone;
        const amountDue = computeAmountDue({
          total: Number((invoice as any).total || 0),
          advanceAmount: (invoice as any).advanceAmount,
          paymentStatus: (invoice as any).paymentStatus,
        });
        if (merchantId && amountDue > 0) {
          const pr = await createPaymentRequest({
            userId: user.id,
            amount: amountDue,
            currency: (invoice.currency as string) || 'CDF',
            countryCode: (profile as any)?.shwaryCountry || 'DRC',
            invoiceId: invoice.id,
            reference: invoice.invoiceNumber,
            description: `${invoice.documentType || 'Document'} ${invoice.invoiceNumber}`,
            recipientName: invoice.clientName,
          });
          if (pr) setPayUrl(buildPaymentUrl(pr.public_token));
        }
      } catch (e) {
        console.warn('Shwary payment link not created', e);
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Erreur lors de la génération');
    } finally {
      setGenerating(false);
    }
  };

  const companyName = profile?.companyName || 'FACELECT';
  const baseMessage = createShareMessage(invoice, pdfUrl || undefined, companyName);
  const shareMessage = payUrl
    ? `${baseMessage}\n\nPayez en ligne via Mobile Money :\n${payUrl}`
    : baseMessage;
  const emailSubject = createEmailSubject(invoice);

  const queueIfOffline = (channel: ShareChannel): boolean => {
    if (isOnline) return false;
    enqueueShare({
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      documentType: invoice.documentType,
      clientName: invoice.clientName,
      channel,
      message: shareMessage,
      emailSubject,
    });
    toast.success('Partage ajouté à la file — il sera envoyé à la reconnexion');
    onOpenChange(false);
    return true;
  };

  const shareWhatsApp = () => {
    if (queueIfOffline('whatsapp')) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank');
  };

  const shareEmail = () => {
    if (queueIfOffline('email')) return;
    const body = pdfUrl 
      ? `${shareMessage}\n\nTéléchargez le document: ${pdfUrl}`
      : shareMessage;
    window.open(
      `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(body)}`,
      '_blank'
    );
  };

  const shareTelegram = () => {
    if (queueIfOffline('telegram')) return;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(pdfUrl || '')}&text=${encodeURIComponent(shareMessage)}`, '_blank');
  };

  const shareSMS = () => {
    if (queueIfOffline('sms')) return;
    window.open(`sms:?body=${encodeURIComponent(shareMessage)}`, '_blank');
  };

  const copyLink = async () => {
    if (!pdfUrl) return;
    try {
      await navigator.clipboard.writeText(pdfUrl);
      setCopied(true);
      toast.success('Lien copié!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Erreur lors de la copie');
    }
  };

  const downloadPDF = () => {
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Partager le document</DialogTitle>
          <DialogDescription>
            Partagez votre document avec un lien de téléchargement
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!isOnline ? (
            <>
              <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-800 dark:text-amber-200">
                Vous êtes hors ligne. Le partage sera ajouté à une file d'attente et envoyé automatiquement à la reconnexion.
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" onClick={shareWhatsApp} className="gap-2 py-5 border-green-500/30 text-green-600 hover:bg-green-50">
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </Button>
                <Button variant="outline" onClick={shareEmail} className="gap-2 py-5 border-blue-500/30 text-blue-600 hover:bg-blue-50">
                  <Mail className="w-4 h-4" /> Email
                </Button>
                <Button variant="outline" onClick={shareTelegram} className="gap-2 py-5 border-sky-500/30 text-sky-600 hover:bg-sky-50">
                  <Send className="w-4 h-4" /> Telegram
                </Button>
                <Button variant="outline" onClick={shareSMS} className="gap-2 py-5 border-purple-500/30 text-purple-600 hover:bg-purple-50">
                  <Phone className="w-4 h-4" /> SMS
                </Button>
              </div>
            </>
          ) : generating ? (
            <div className="flex items-center justify-center py-8 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="text-muted-foreground">Génération du PDF...</span>
            </div>
          ) : pdfUrl ? (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">Lien de téléchargement</label>
                <div className="flex gap-2">
                  <Input value={pdfUrl} readOnly className="text-xs" />
                  <Button variant="outline" size="icon" onClick={copyLink}>
                    {copied ? (
                      <Check className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>

              {payUrl && (
                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-1"><EmojiIcon e="💳" /> Lien de paiement Mobile Money</label>
                  <div className="flex gap-2">
                    <Input value={payUrl} readOnly className="text-xs" />
                    <Button variant="outline" size="icon" onClick={async () => { await navigator.clipboard.writeText(payUrl); toast.success('Lien copié!'); }}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
                    <div>
                      <Label className="text-sm">Email automatique après paiement</Label>
                      <p className="text-[11px] text-muted-foreground">Envoyer la facture au client dès la confirmation du paiement (Resend)</p>
                    </div>
                    <Switch checked={autoEmail} onCheckedChange={toggleAutoEmail} />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={shareWhatsApp}
                  className="gap-2 py-5 border-green-500/30 text-green-600 hover:bg-green-50"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </Button>
                <Button
                  variant="outline"
                  onClick={shareEmail}
                  className="gap-2 py-5 border-blue-500/30 text-blue-600 hover:bg-blue-50"
                >
                  <Mail className="w-4 h-4" />
                  Email
                </Button>
                <Button
                  variant="outline"
                  onClick={shareTelegram}
                  className="gap-2 py-5 border-sky-500/30 text-sky-600 hover:bg-sky-50"
                >
                  <Send className="w-4 h-4" />
                  Telegram
                </Button>
                <Button
                  variant="outline"
                  onClick={shareSMS}
                  className="gap-2 py-5 border-purple-500/30 text-purple-600 hover:bg-purple-50"
                >
                  <Phone className="w-4 h-4" />
                  SMS
                </Button>
              </div>

              <Button onClick={downloadPDF} className="w-full btn-facelect gap-2">
                <Download className="w-4 h-4" />
                Télécharger le PDF
              </Button>
            </>
          ) : (
            <Button onClick={generateAndUpload} className="w-full btn-facelect gap-2">
              <Link2 className="w-4 h-4" />
              Générer le lien de partage
            </Button>
          )}
        </div>

        {/* Hidden preview for PDF generation */}
        <div className="fixed left-[-9999px] top-0">
          <div ref={previewRef}>
            <InvoicePreview invoice={invoice} template={template} companyProfile={profile as any} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
