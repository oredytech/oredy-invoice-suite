 import { amountDue } from '@/lib/invoiceAdvance';
import { useState, useEffect, useCallback } from 'react';
 import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
 import { toast } from 'sonner';
 import { PaymentReminder, ReminderStatus, Invoice } from '@/types/invoice';
 import { getMetadata, setMetadata } from '@/lib/offlineDatabase';
 
 const STORAGE_KEY = 'payment-reminders';
 
 export const usePaymentReminders = () => {
   const { user } = useOfflineAuth();
   const [reminders, setReminders] = useState<PaymentReminder[]>([]);
   const [loading, setLoading] = useState(true);
 
   const loadReminders = useCallback(async () => {
     if (!user) {
       setReminders([]);
       setLoading(false);
       return;
     }
 
     try {
       const stored = await getMetadata(`${STORAGE_KEY}-${user.id}`);
       setReminders(stored || []);
     } catch (error) {
       console.error('Error loading reminders:', error);
     } finally {
       setLoading(false);
     }
   }, [user]);
 
   useEffect(() => {
     loadReminders();
   }, [loadReminders]);
 
   const saveToStorage = async (items: PaymentReminder[]) => {
     if (!user) return;
     await setMetadata(`${STORAGE_KEY}-${user.id}`, items);
   };
 
   const createReminder = async (
     invoice: Invoice,
     reminderDate: string,
     message?: string
   ): Promise<PaymentReminder | null> => {
     if (!user) return null;
 
     const daysOverdue = Math.floor(
       (new Date().getTime() - new Date(invoice.date).getTime()) / (1000 * 60 * 60 * 24)
     );
 
     const newReminder: PaymentReminder = {
       id: crypto.randomUUID(),
       invoiceId: invoice.id,
       userId: user.id,
       reminderDate,
       status: 'pending',
       message,
       daysOverdue,
       createdAt: new Date().toISOString(),
     };
 
     const updated = [...reminders, newReminder];
     setReminders(updated);
     await saveToStorage(updated);
 
     return newReminder;
   };
 
   const updateReminderStatus = async (
     id: string,
     status: ReminderStatus
   ): Promise<void> => {
     const updated = reminders.map((r) =>
       r.id === id ? { ...r, status } : r
     );
     setReminders(updated);
     await saveToStorage(updated);
   };
 
   const deleteReminder = async (id: string): Promise<void> => {
     const updated = reminders.filter((r) => r.id !== id);
     setReminders(updated);
     await saveToStorage(updated);
   };
 
   const getPendingReminders = (): PaymentReminder[] => {
     const today = new Date().toISOString().split('T')[0];
     return reminders.filter((r) => r.status === 'pending' && r.reminderDate <= today);
   };
 
   const getRemindersForInvoice = (invoiceId: string): PaymentReminder[] => {
     return reminders.filter((r) => r.invoiceId === invoiceId);
   };
 
   const generateAutoReminders = async (
     unpaidInvoices: Invoice[]
   ): Promise<number> => {
     if (!user) return 0;
 
     const today = new Date();
     let created = 0;
 
     for (const invoice of unpaidInvoices) {
       const invoiceDate = new Date(invoice.date);
       const daysSinceInvoice = Math.floor(
         (today.getTime() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24)
       );
 
       // Create reminders at 7, 14, 30, and 60 days
       const reminderDays = [7, 14, 30, 60];
       const existingReminders = reminders.filter((r) => r.invoiceId === invoice.id);
 
       for (const days of reminderDays) {
         if (daysSinceInvoice >= days) {
           const hasReminder = existingReminders.some((r) => r.daysOverdue === days);
           if (!hasReminder) {
             await createReminder(
               invoice,
               today.toISOString().split('T')[0],
               getDefaultReminderMessage(invoice, days)
             );
             created++;
           }
         }
       }
     }
 
     if (created > 0) {
       toast.info(`${created} rappel(s) de paiement créé(s)`);
     }
 
     return created;
   };
 
   return {
     reminders,
     loading,
     createReminder,
     updateReminderStatus,
     deleteReminder,
     getPendingReminders,
     getRemindersForInvoice,
     generateAutoReminders,
   };
 };
 
 function getDefaultReminderMessage(invoice: Invoice, daysOverdue: number): string {
   const urgency = daysOverdue >= 30 ? 'URGENT: ' : '';
   return `${urgency}Bonjour ${invoice.clientName},\n\nNous vous rappelons que la facture N° ${invoice.invoiceNumber} d'un montant de ${amountDue(invoice).toLocaleString()} ${invoice.currency} est en attente de paiement depuis ${daysOverdue} jours.\n\nMerci de procéder au règlement dans les meilleurs délais.\n\nCordialement`;
 }