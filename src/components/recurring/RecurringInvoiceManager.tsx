 import { useState } from 'react';
 import {
   CalendarClock,
   Plus,
   Trash2,
   Play,
   Pause,
   Edit,
   FileText,
   Clock,
 } from 'lucide-react';
 import { toast } from 'sonner';
 import { useRecurringInvoices } from '@/hooks/useRecurringInvoices';
 import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
 import { RecurringInvoice, RecurrenceFrequency, Currency, InvoiceItem, ALL_CURRENCIES, CURRENCY_CONFIG } from '@/types/invoice';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Label } from '@/components/ui/label';
 import { Textarea } from '@/components/ui/textarea';
 import {
   Dialog,
   DialogContent,
   DialogHeader,
   DialogTitle,
 } from '@/components/ui/dialog';
 import {
   Select,
   SelectContent,
   SelectItem,
   SelectTrigger,
   SelectValue,
 } from '@/components/ui/select';
 import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 
 const FREQUENCY_LABELS: Record<RecurrenceFrequency, string> = {
   weekly: 'Hebdomadaire',
   monthly: 'Mensuel',
   quarterly: 'Trimestriel',
   yearly: 'Annuel',
 };
 
 export default function RecurringInvoiceManager() {
   const {
     recurringInvoices,
     loading,
     addRecurringInvoice,
     deleteRecurringInvoice,
     toggleActive,
     getDueInvoices,
     markAsGenerated,
   } = useRecurringInvoices();
   const { addInvoice } = useOfflineInvoices();
 
   const [showDialog, setShowDialog] = useState(false);
   const [clientName, setClientName] = useState('');
   const [clientWebsite, setClientWebsite] = useState('');
   const [currency, setCurrency] = useState<Currency>('USD');
   const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
   const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
   const [endDate, setEndDate] = useState('');
   const [note, setNote] = useState('');
   const [items, setItems] = useState<InvoiceItem[]>([
     { id: crypto.randomUUID(), designation: '', priceHT: 0, quantity: 1, sortOrder: 0 },
   ]);
 
   const resetForm = () => {
     setClientName('');
     setClientWebsite('');
     setCurrency('USD');
     setFrequency('monthly');
     setStartDate(new Date().toISOString().split('T')[0]);
     setEndDate('');
     setNote('');
     setItems([{ id: crypto.randomUUID(), designation: '', priceHT: 0, quantity: 1, sortOrder: 0 }]);
   };
 
   const handleCreate = async () => {
     if (!clientName || !items.some((i) => i.designation)) {
       toast.error('Remplissez les champs obligatoires');
       return;
     }
 
     await addRecurringInvoice({
       clientName,
       clientWebsite,
       currency,
       items,
       note,
       frequency,
       startDate,
       endDate: endDate || undefined,
       nextDueDate: startDate,
       isActive: true,
     });
 
     setShowDialog(false);
     resetForm();
   };
 
   const handleGenerateNow = async (recurring: RecurringInvoice) => {
     const total = recurring.items.reduce(
       (sum, item) => sum + (item.priceHT || 0) * (item.quantity || 1),
       0
     );
 
     const result = await addInvoice({
       documentType: 'facture',
       clientName: recurring.clientName,
       clientWebsite: recurring.clientWebsite,
       paymentStatus: 'unpaid',
       currency: recurring.currency,
       date: new Date().toISOString().split('T')[0],
       paymentMethod: '',
       note: recurring.note,
       items: recurring.items,
       total,
       invoiceNumber: `REC-${Date.now().toString(36).toUpperCase()}`,
       templateId: recurring.templateId,
     });
 
     if (result) {
       await markAsGenerated(recurring.id);
       toast.success('Facture générée!');
     }
   };
 
   const dueInvoices = getDueInvoices();
 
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
           <CalendarClock className="w-5 h-5 text-primary" />
           <h2 className="text-lg font-semibold">Factures Récurrentes</h2>
           {dueInvoices.length > 0 && (
             <Badge variant="destructive" className="ml-2">
               {dueInvoices.length} à générer
             </Badge>
           )}
         </div>
         <Button onClick={() => setShowDialog(true)} size="sm" className="btn-oredy gap-2">
           <Plus className="w-4 h-4" />
           Nouvelle
         </Button>
       </div>
 
       {recurringInvoices.length === 0 ? (
         <Card className="border-dashed">
           <CardContent className="py-8 text-center">
             <CalendarClock className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
             <p className="text-muted-foreground">
               Créez des factures automatiques pour vos clients réguliers
             </p>
           </CardContent>
         </Card>
       ) : (
         <div className="grid gap-4 md:grid-cols-2">
           {recurringInvoices.map((recurring) => (
             <Card key={recurring.id} className={!recurring.isActive ? 'opacity-60' : ''}>
               <CardHeader className="pb-2">
                 <div className="flex items-start justify-between">
                   <div>
                     <CardTitle className="text-base">{recurring.clientName}</CardTitle>
                     <p className="text-sm text-muted-foreground">
                       {FREQUENCY_LABELS[recurring.frequency]}
                     </p>
                   </div>
                   <Badge variant={recurring.isActive ? 'default' : 'secondary'}>
                     {recurring.isActive ? 'Actif' : 'Pausé'}
                   </Badge>
                 </div>
               </CardHeader>
               <CardContent className="space-y-3">
                 <div className="flex items-center justify-between text-sm">
                   <span className="text-muted-foreground">Prochain:</span>
                   <span className="font-medium">
                     {new Date(recurring.nextDueDate).toLocaleDateString('fr-FR')}
                   </span>
                 </div>
                 <div className="flex items-center justify-between text-sm">
                   <span className="text-muted-foreground">Total:</span>
                   <span className="font-semibold text-primary">
                     {recurring.items
                       .reduce((s, i) => s + i.priceHT * i.quantity, 0)
                       .toLocaleString()}{' '}
                     {recurring.currency}
                   </span>
                 </div>
                 <div className="flex items-center justify-between text-sm">
                   <span className="text-muted-foreground">Générées:</span>
                   <span>{recurring.generatedCount}</span>
                 </div>
                 <div className="flex gap-2 pt-2 border-t">
                   <Button
                     variant="outline"
                     size="sm"
                     onClick={() => toggleActive(recurring.id)}
                     className="flex-1"
                   >
                     {recurring.isActive ? (
                       <>
                         <Pause className="w-3 h-3 mr-1" /> Pause
                       </>
                     ) : (
                       <>
                         <Play className="w-3 h-3 mr-1" /> Activer
                       </>
                     )}
                   </Button>
                   <Button
                     variant="default"
                     size="sm"
                     onClick={() => handleGenerateNow(recurring)}
                     className="flex-1 btn-oredy"
                   >
                     <FileText className="w-3 h-3 mr-1" /> Générer
                   </Button>
                   <Button
                     variant="ghost"
                     size="icon"
                     onClick={() => deleteRecurringInvoice(recurring.id)}
                     className="text-destructive"
                   >
                     <Trash2 className="w-4 h-4" />
                   </Button>
                 </div>
               </CardContent>
             </Card>
           ))}
         </div>
       )}
 
       <Dialog open={showDialog} onOpenChange={setShowDialog}>
         <DialogContent className="max-w-lg max-h-[90vh] overflow-auto">
           <DialogHeader>
             <DialogTitle>Nouvelle Facture Récurrente</DialogTitle>
           </DialogHeader>
           <div className="space-y-4">
             <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                 <Label>Client *</Label>
                 <Input
                   value={clientName}
                   onChange={(e) => setClientName(e.target.value)}
                   placeholder="Nom du client"
                   className="input-oredy"
                 />
               </div>
               <div className="space-y-2">
                 <Label>Fréquence</Label>
                 <Select value={frequency} onValueChange={(v) => setFrequency(v as RecurrenceFrequency)}>
                   <SelectTrigger className="input-oredy">
                     <SelectValue />
                   </SelectTrigger>
                   <SelectContent>
                     <SelectItem value="weekly">Hebdomadaire</SelectItem>
                     <SelectItem value="monthly">Mensuel</SelectItem>
                     <SelectItem value="quarterly">Trimestriel</SelectItem>
                     <SelectItem value="yearly">Annuel</SelectItem>
                   </SelectContent>
                 </Select>
               </div>
             </div>
 
             <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                 <Label>Date de début</Label>
                 <Input
                   type="date"
                   value={startDate}
                   onChange={(e) => setStartDate(e.target.value)}
                   className="input-oredy"
                 />
               </div>
               <div className="space-y-2">
                 <Label>Date de fin (optionnel)</Label>
                 <Input
                   type="date"
                   value={endDate}
                   onChange={(e) => setEndDate(e.target.value)}
                   className="input-oredy"
                 />
               </div>
             </div>
 
             <div className="space-y-2">
               <Label>Désignation *</Label>
               <Input
                 value={items[0]?.designation || ''}
                 onChange={(e) =>
                   setItems([{ ...items[0], designation: e.target.value }])
                 }
                 placeholder="Service mensuel..."
                 className="input-oredy"
               />
             </div>
 
             <div className="grid grid-cols-3 gap-4">
               <div className="space-y-2">
                 <Label>Prix</Label>
                 <Input
                   type="number"
                   value={items[0]?.priceHT || ''}
                   onChange={(e) =>
                     setItems([{ ...items[0], priceHT: Number(e.target.value) }])
                   }
                   className="input-oredy"
                 />
               </div>
               <div className="space-y-2">
                 <Label>Quantité</Label>
                 <Input
                   type="number"
                   value={items[0]?.quantity || 1}
                   onChange={(e) =>
                     setItems([{ ...items[0], quantity: Number(e.target.value) }])
                   }
                   className="input-oredy"
                 />
               </div>
               <div className="space-y-2">
                 <Label>Devise</Label>
                 <Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
                   <SelectTrigger className="input-oredy">
                     <SelectValue />
                   </SelectTrigger>
                   <SelectContent>
                     {ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}
                   </SelectContent>
                 </Select>
               </div>
             </div>
 
             <div className="space-y-2">
               <Label>Note</Label>
               <Textarea
                 value={note}
                 onChange={(e) => setNote(e.target.value)}
                 placeholder="Note pour cette facture..."
                 className="input-oredy"
               />
             </div>
 
             <div className="flex justify-end gap-3 pt-4">
               <Button variant="outline" onClick={() => setShowDialog(false)}>
                 Annuler
               </Button>
               <Button onClick={handleCreate} className="btn-oredy">
                 Créer
               </Button>
             </div>
           </div>
         </DialogContent>
       </Dialog>
     </div>
   );
 }