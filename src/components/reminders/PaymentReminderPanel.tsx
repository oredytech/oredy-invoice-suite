 import { amountDue } from '@/lib/invoiceAdvance';
import { needsPayment } from '@/lib/moneyTotals';
import { useState, useEffect } from 'react';
 import {
   Bell,
   BellRing,
   Mail,
   MessageCircle,
   Check,
   X,
   Clock,
   AlertTriangle,
 } from 'lucide-react';
 import { toast } from 'sonner';
 import { usePaymentReminders } from '@/hooks/usePaymentReminders';
 import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
 import { PaymentReminder, Invoice } from '@/types/invoice';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 import {
   Dialog,
   DialogContent,
   DialogHeader,
   DialogTitle,
 } from '@/components/ui/dialog';
 import { Textarea } from '@/components/ui/textarea';
 
 export default function PaymentReminderPanel() {
   const { invoices } = useOfflineInvoices();
   const {
     reminders,
     loading,
     getPendingReminders,
     updateReminderStatus,
     deleteReminder,
     generateAutoReminders,
   } = usePaymentReminders();
 
   const [selectedReminder, setSelectedReminder] = useState<PaymentReminder | null>(null);
   const [customMessage, setCustomMessage] = useState('');
 
   const unpaidInvoices = invoices.filter(needsPayment);
   const pendingReminders = getPendingReminders();
 
   useEffect(() => {
     // Auto-generate reminders for overdue invoices
     if (unpaidInvoices.length > 0) {
       generateAutoReminders(unpaidInvoices);
     }
   }, [unpaidInvoices.length]);
 
   const getInvoiceForReminder = (reminder: PaymentReminder): Invoice | undefined => {
     return invoices.find((inv) => inv.id === reminder.invoiceId);
   };
 
   const handleSendReminder = async (reminder: PaymentReminder, via: 'whatsapp' | 'email') => {
     const invoice = getInvoiceForReminder(reminder);
     if (!invoice) return;
 
     const message = customMessage || reminder.message || '';
 
     if (via === 'whatsapp') {
       window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
     } else {
       window.open(
         `mailto:?subject=Rappel de paiement - Facture N° ${invoice.invoiceNumber}&body=${encodeURIComponent(message)}`,
         '_blank'
       );
     }
 
     await updateReminderStatus(reminder.id, 'sent');
     setSelectedReminder(null);
     setCustomMessage('');
     toast.success('Rappel envoyé!');
   };
 
   const handleDismiss = async (reminder: PaymentReminder) => {
     await updateReminderStatus(reminder.id, 'acknowledged');
     toast.success('Rappel marqué comme traité');
   };
 
   if (loading) {
     return (
       <div className="flex items-center justify-center h-32">
         <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
       </div>
     );
   }
 
   return (
     <div className="space-y-6">
       <div className="flex items-center justify-between">
         <div className="flex items-center gap-2">
           <BellRing className="w-5 h-5 text-primary" />
           <h2 className="text-lg font-semibold">Rappels de Paiement</h2>
           {pendingReminders.length > 0 && (
             <Badge variant="destructive" className="ml-2 animate-pulse">
               {pendingReminders.length} en attente
             </Badge>
           )}
         </div>
       </div>
 
       {pendingReminders.length === 0 && unpaidInvoices.length === 0 ? (
         <Card className="border-dashed">
           <CardContent className="py-8 text-center">
             <Bell className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
             <p className="text-muted-foreground">Aucune facture impayée</p>
           </CardContent>
         </Card>
       ) : pendingReminders.length === 0 ? (
         <Card className="border-primary/30 bg-primary/5">
           <CardContent className="py-6 text-center">
             <Check className="w-10 h-10 mx-auto text-primary mb-2" />
             <p className="text-primary font-medium">Tous les rappels sont à jour</p>
             <p className="text-sm text-primary/70 mt-1">
               {unpaidInvoices.length} facture(s) impayée(s) en cours de suivi
             </p>
           </CardContent>
         </Card>
       ) : (
         <div className="space-y-3">
           {pendingReminders.map((reminder) => {
             const invoice = getInvoiceForReminder(reminder);
             if (!invoice) return null;
 
             const isUrgent = reminder.daysOverdue >= 30;
 
             return (
               <Card
                 key={reminder.id}
                 className={isUrgent ? 'border-destructive/50 bg-destructive/5' : ''}
               >
                 <CardContent className="py-4">
                   <div className="flex items-start justify-between gap-4">
                     <div className="flex-1">
                       <div className="flex items-center gap-2 mb-1">
                         {isUrgent && (
                           <AlertTriangle className="w-4 h-4 text-destructive" />
                         )}
                         <span className="font-semibold">{invoice.clientName}</span>
                         <Badge variant="outline" className="text-xs">
                           N° {invoice.invoiceNumber}
                         </Badge>
                       </div>
                       <div className="flex items-center gap-4 text-sm text-muted-foreground">
                         <span className="flex items-center gap-1">
                           <Clock className="w-3 h-3" />
                           {reminder.daysOverdue} jours de retard
                         </span>
                         <span className="font-medium text-primary">
                           {amountDue(invoice).toLocaleString()} {invoice.currency}
                         </span>
                       </div>
                     </div>
                     <div className="flex gap-2">
                       <Button
                         variant="outline"
                         size="sm"
                         onClick={() => {
                           setSelectedReminder(reminder);
                           setCustomMessage(reminder.message || '');
                         }}
                         className="gap-1"
                       >
                         <Mail className="w-3 h-3" />
                         Envoyer
                       </Button>
                       <Button
                         variant="ghost"
                         size="icon"
                         onClick={() => handleDismiss(reminder)}
                         className="text-muted-foreground"
                       >
                         <Check className="w-4 h-4" />
                       </Button>
                     </div>
                   </div>
                 </CardContent>
               </Card>
             );
           })}
         </div>
       )}
 
       {/* Unpaid Invoices Summary */}
       {unpaidInvoices.length > 0 && (
         <Card>
           <CardHeader className="pb-2">
             <CardTitle className="text-base flex items-center gap-2">
               <Clock className="w-4 h-4" />
               Factures Impayées ({unpaidInvoices.length})
             </CardTitle>
           </CardHeader>
           <CardContent>
             <div className="space-y-2 max-h-48 overflow-auto">
               {unpaidInvoices.slice(0, 5).map((inv) => (
                 <div
                   key={inv.id}
                   className="flex items-center justify-between py-2 border-b last:border-0"
                 >
                   <div>
                     <span className="font-medium">{inv.clientName}</span>
                     <span className="text-xs text-muted-foreground ml-2">
                       {new Date(inv.date).toLocaleDateString('fr-FR')}
                     </span>
                   </div>
                   <span className="font-semibold text-primary">
                     {amountDue(inv).toLocaleString()} {inv.currency}
                   </span>
                 </div>
               ))}
               {unpaidInvoices.length > 5 && (
                 <p className="text-sm text-muted-foreground text-center pt-2">
                   +{unpaidInvoices.length - 5} autres...
                 </p>
               )}
             </div>
           </CardContent>
         </Card>
       )}
 
       {/* Send Reminder Dialog */}
       <Dialog open={!!selectedReminder} onOpenChange={() => setSelectedReminder(null)}>
         <DialogContent>
           <DialogHeader>
             <DialogTitle>Envoyer un rappel</DialogTitle>
           </DialogHeader>
           {selectedReminder && (
             <div className="space-y-4">
               <Textarea
                 value={customMessage}
                 onChange={(e) => setCustomMessage(e.target.value)}
                 placeholder="Message personnalisé..."
                 className="min-h-[150px]"
               />
               <div className="flex gap-3">
                 <Button
                   onClick={() => handleSendReminder(selectedReminder, 'whatsapp')}
                   className="flex-1 bg-primary hover:bg-primary/90 gap-2"
                 >
                   <MessageCircle className="w-4 h-4" />
                   WhatsApp
                 </Button>
                 <Button
                   onClick={() => handleSendReminder(selectedReminder, 'email')}
                   variant="outline"
                   className="flex-1 gap-2"
                 >
                   <Mail className="w-4 h-4" />
                   Email
                 </Button>
               </div>
             </div>
           )}
         </DialogContent>
       </Dialog>
     </div>
   );
 }