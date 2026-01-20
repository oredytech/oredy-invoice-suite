import { Download, Mail, MessageCircle, Send, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface ShareActionsProps {
  onDownloadPDF: () => void;
  clientName: string;
  invoiceNumber: string;
  total: number;
  currency: string;
}

export const ShareActions = ({ 
  onDownloadPDF, 
  clientName, 
  invoiceNumber, 
  total, 
  currency 
}: ShareActionsProps) => {
  const message = `Bonjour ${clientName},\n\nVeuillez trouver ci-joint votre facture N° ${invoiceNumber} d'un montant de ${total} ${currency}.\n\nCordialement,\nOredy Technologies`;
  const encodedMessage = encodeURIComponent(message);

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodedMessage}`, '_blank');
    toast.success('Ouverture de WhatsApp...');
  };

  const shareTelegram = () => {
    window.open(`https://t.me/share/url?text=${encodedMessage}`, '_blank');
    toast.success('Ouverture de Telegram...');
  };

  const shareEmail = () => {
    const subject = encodeURIComponent(`Facture N° ${invoiceNumber} - Oredy Technologies`);
    window.open(`mailto:?subject=${subject}&body=${encodedMessage}`, '_blank');
    toast.success('Ouverture du client email...');
  };

  const shareSMS = () => {
    window.open(`sms:?body=${encodedMessage}`, '_blank');
    toast.success('Ouverture des SMS...');
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <h3 className="font-semibold text-lg text-foreground">Actions</h3>
      
      <Button onClick={onDownloadPDF} className="w-full btn-oredy gap-2 py-6 text-base">
        <Download className="w-5 h-5" />
        Télécharger en PDF
      </Button>

      <div className="pt-4 border-t border-border">
        <p className="text-sm text-muted-foreground mb-3">Partager via</p>
        <div className="grid grid-cols-2 gap-3">
          <Button 
            variant="outline" 
            onClick={shareWhatsApp}
            className="gap-2 py-5 border-green-500/30 text-green-600 hover:bg-green-50 hover:border-green-500"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </Button>
          <Button 
            variant="outline" 
            onClick={shareEmail}
            className="gap-2 py-5 border-blue-500/30 text-blue-600 hover:bg-blue-50 hover:border-blue-500"
          >
            <Mail className="w-4 h-4" />
            Email
          </Button>
          <Button 
            variant="outline" 
            onClick={shareTelegram}
            className="gap-2 py-5 border-sky-500/30 text-sky-600 hover:bg-sky-50 hover:border-sky-500"
          >
            <Send className="w-4 h-4" />
            Telegram
          </Button>
          <Button 
            variant="outline" 
            onClick={shareSMS}
            className="gap-2 py-5 border-purple-500/30 text-purple-600 hover:bg-purple-50 hover:border-purple-500"
          >
            <Phone className="w-4 h-4" />
            SMS
          </Button>
        </div>
      </div>
    </div>
  );
};
