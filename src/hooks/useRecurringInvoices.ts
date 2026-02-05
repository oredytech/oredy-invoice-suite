 import { useState, useEffect, useCallback } from 'react';
 import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
 import { toast } from 'sonner';
 import {
   RecurringInvoice,
   InvoiceItem,
   Currency,
   RecurrenceFrequency,
 } from '@/types/invoice';
 import { getMetadata, setMetadata } from '@/lib/offlineDatabase';
 
 const STORAGE_KEY = 'recurring-invoices';
 
 export const useRecurringInvoices = () => {
   const { user } = useOfflineAuth();
   const [recurringInvoices, setRecurringInvoices] = useState<RecurringInvoice[]>([]);
   const [loading, setLoading] = useState(true);
 
   const loadRecurringInvoices = useCallback(async () => {
     if (!user) {
       setRecurringInvoices([]);
       setLoading(false);
       return;
     }
 
     try {
       const stored = await getMetadata(`${STORAGE_KEY}-${user.id}`);
       setRecurringInvoices(stored || []);
     } catch (error) {
       console.error('Error loading recurring invoices:', error);
     } finally {
       setLoading(false);
     }
   }, [user]);
 
   useEffect(() => {
     loadRecurringInvoices();
   }, [loadRecurringInvoices]);
 
   const saveToStorage = async (invoices: RecurringInvoice[]) => {
     if (!user) return;
     await setMetadata(`${STORAGE_KEY}-${user.id}`, invoices);
   };
 
   const addRecurringInvoice = async (
     data: Omit<RecurringInvoice, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'generatedCount' | 'lastGeneratedAt'>
   ): Promise<RecurringInvoice | null> => {
     if (!user) {
       toast.error('Vous devez être connecté');
       return null;
     }
 
     const newRecurring: RecurringInvoice = {
       ...data,
       id: crypto.randomUUID(),
       userId: user.id,
       generatedCount: 0,
       createdAt: new Date().toISOString(),
       updatedAt: new Date().toISOString(),
     };
 
     const updated = [...recurringInvoices, newRecurring];
     setRecurringInvoices(updated);
     await saveToStorage(updated);
 
     toast.success('Facture récurrente créée!');
     return newRecurring;
   };
 
   const updateRecurringInvoice = async (
     id: string,
     data: Partial<RecurringInvoice>
   ): Promise<boolean> => {
     const updated = recurringInvoices.map((r) =>
       r.id === id ? { ...r, ...data, updatedAt: new Date().toISOString() } : r
     );
     setRecurringInvoices(updated);
     await saveToStorage(updated);
     toast.success('Facture récurrente mise à jour');
     return true;
   };
 
   const deleteRecurringInvoice = async (id: string): Promise<void> => {
     const updated = recurringInvoices.filter((r) => r.id !== id);
     setRecurringInvoices(updated);
     await saveToStorage(updated);
     toast.success('Facture récurrente supprimée');
   };
 
   const toggleActive = async (id: string): Promise<void> => {
     const recurring = recurringInvoices.find((r) => r.id === id);
     if (recurring) {
       await updateRecurringInvoice(id, { isActive: !recurring.isActive });
     }
   };
 
   const getNextDueDate = (currentDate: string, frequency: RecurrenceFrequency): string => {
     const date = new Date(currentDate);
     switch (frequency) {
       case 'weekly':
         date.setDate(date.getDate() + 7);
         break;
       case 'monthly':
         date.setMonth(date.getMonth() + 1);
         break;
       case 'quarterly':
         date.setMonth(date.getMonth() + 3);
         break;
       case 'yearly':
         date.setFullYear(date.getFullYear() + 1);
         break;
     }
     return date.toISOString().split('T')[0];
   };
 
   const getDueInvoices = (): RecurringInvoice[] => {
     const today = new Date().toISOString().split('T')[0];
     return recurringInvoices.filter(
       (r) => r.isActive && r.nextDueDate <= today && (!r.endDate || r.endDate >= today)
     );
   };
 
   const markAsGenerated = async (id: string): Promise<void> => {
     const recurring = recurringInvoices.find((r) => r.id === id);
     if (recurring) {
       await updateRecurringInvoice(id, {
         lastGeneratedAt: new Date().toISOString(),
         nextDueDate: getNextDueDate(recurring.nextDueDate, recurring.frequency),
         generatedCount: recurring.generatedCount + 1,
       });
     }
   };
 
   return {
     recurringInvoices,
     loading,
     addRecurringInvoice,
     updateRecurringInvoice,
     deleteRecurringInvoice,
     toggleActive,
     getDueInvoices,
     markAsGenerated,
     getNextDueDate,
   };
 };