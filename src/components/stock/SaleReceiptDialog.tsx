import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Printer, Receipt, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Invoice, DocumentTemplate } from '@/types/invoice';
import type { Profile } from '@/hooks/useOfflineProfile';
import { RECEIPT_WIDTH_MM } from '@/lib/stockSale';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import receiptCss from './thermalReceipt.css?inline';
import './thermalReceipt.css';

type Props = { invoice: Invoice | null; profile: Profile | null; logoUrl?: string; template?: DocumentTemplate | null; onClose: () => void };
const amount = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function ThermalReceipt({ invoice, profile, logoUrl, template }: { invoice: Invoice; profile: Profile | null; logoUrl?: string; template?: DocumentTemplate | null }) {
  const legal = invoice.legalSnapshot || profile;
  // The user's POS template drives the receipt; company identity always comes from the profile.
  logoUrl = template?.logoUrl || logoUrl;
  const accent = template?.primaryColor;
  const phone = profile?.companyPhone || template?.footerPhone;
  const email = profile?.companyEmail || template?.footerEmail;
  return <article className="thermal-receipt" aria-label="Reçu de vente">
    <header>
      {logoUrl && <img src={logoUrl} alt="Logo du vendeur" />}
      <h2 style={accent ? { color: accent } : undefined}>{profile?.companyName || template?.headerTitle || 'FACELECT'}</h2>
      {profile?.companyAddress && <p>{profile.companyAddress}</p>}
      {phone && <p>{phone}</p>}
      {email && <p>{email}</p>}
      {legal?.rccm && <p>RCCM : {legal.rccm}</p>}
      {legal?.idNat && <p>ID Nat : {legal.idNat}</p>}
      {legal?.taxNumber && <p>N° fiscal : {legal.taxNumber}</p>}
    </header>
    <section>
      <p><strong>REÇU DE VENTE · PAYÉ</strong></p>
      <p>Facture : {invoice.invoiceNumber}</p>
      <p>Date : {invoice.date.split('-').reverse().join('/')} · {new Date(invoice.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
      <p>Client : {invoice.clientName}</p>
    </section>
    <section>
      {invoice.items.map(item => <div className="receipt-item" key={item.id}>
        <strong>{item.designation}</strong>
        <div className="receipt-row"><span>{item.quantity} × {amount(item.priceHT)}</span><strong>{amount(Math.round(item.quantity * item.priceHT * 100) / 100)} {invoice.currency}</strong></div>
      </div>)}
    </section>
    <section>
      <div className="receipt-row receipt-total"><span>TOTAL</span><span>{amount(invoice.total)} {invoice.currency}</span></div>
      <div className="receipt-row"><span>Montant payé</span><span>{amount(invoice.total)} {invoice.currency}</span></div>
      <div className="receipt-row"><span>Reste à payer</span><span>{amount(0)} {invoice.currency}</span></div>
      <p>Paiement : {invoice.paymentMethod}</p>
    </section>
    <footer>
      {(template?.signatureUrl || template?.stampUrl) && <div className="receipt-marks">
        {template?.signatureUrl && <img src={template.signatureUrl} alt="Signature" />}
        {template?.stampUrl && <img src={template.stampUrl} alt="Cachet" />}
      </div>}
      {template?.footerWebsite && <p>{template.footerWebsite}</p>}
      <p>Merci pour votre achat !</p><p>Créé avec FACELECT</p></footer>
  </article>;
}

export function SaleReceiptDialog({ invoice, profile, logoUrl, template, onClose }: Props) {
  const [printing, setPrinting] = useState(false);
  const print = async () => {
    if (!invoice || printing) return;
    setPrinting(true);
    const frame = document.createElement('iframe');
    frame.className = 'thermal-receipt-print-frame';
    frame.title = 'Impression du reçu 58 mm';
    document.body.appendChild(frame);
    try {
      const doc = frame.contentDocument;
      const win = frame.contentWindow;
      if (!doc || !win) throw new Error('Impression indisponible.');
      doc.open();
      doc.write(`<!doctype html><html lang="fr"><head><meta charset="UTF-8"><title>Reçu de vente</title><style>${receiptCss}\nhtml, body { margin: 0; padding: 0; width: ${RECEIPT_WIDTH_MM}mm; }</style></head><body>${renderToStaticMarkup(<ThermalReceipt invoice={invoice} profile={profile} logoUrl={logoUrl} template={template} />)}</body></html>`);
      doc.close();
      await doc.fonts.ready;
      await Promise.all(Array.from(doc.images).map(img => img.decode().catch(() => undefined)));
      const paperHeight = Math.max(40, Math.ceil((doc.querySelector('article')?.getBoundingClientRect().height || 0) * 25.4 / 96) + 2);
      const pageStyle = doc.createElement('style');
      pageStyle.textContent = `@page { size: ${RECEIPT_WIDTH_MM}mm ${paperHeight}mm; margin: 0; }`;
      doc.head.appendChild(pageStyle);
      win.addEventListener('afterprint', () => frame.remove(), { once: true });
      win.focus();
      win.print();
      // Some mobile browsers do not dispatch afterprint.
      window.setTimeout(() => frame.remove(), 120_000);
    } catch (error) {
      frame.remove();
      toast.error(error instanceof Error ? error.message : 'Impossible d’imprimer le reçu.');
    } finally { setPrinting(false); }
  };
  return <Dialog open={!!invoice} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-w-sm max-h-[90dvh] flex flex-col">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><Receipt className="h-5 w-5 text-primary" />Reçu de vente</DialogTitle><DialogDescription>{invoice?.invoiceNumber} · 58 mm</DialogDescription></DialogHeader>
      <div className="overflow-y-auto min-h-0 rounded-xl border bg-muted p-3">
        {invoice && <ThermalReceipt invoice={invoice} profile={profile} logoUrl={logoUrl} template={template} />}
      </div>
      <div className="flex gap-2 shrink-0">
        <Button variant="outline" className="flex-1" onClick={onClose}>Fermer</Button>
        <Button className="flex-1 gap-2" onClick={print} disabled={printing}>{printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}Imprimer</Button>
      </div>
    </DialogContent>
  </Dialog>;
}