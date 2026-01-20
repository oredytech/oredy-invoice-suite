import { useState, useEffect } from 'react';
import { Invoice, DashboardStats } from '@/types/invoice';

const STORAGE_KEY = 'oredy_invoices';

// Generate invoice number with leading zeros
const generateInvoiceNumber = (count: number): string => {
  return String(count + 1).padStart(6, '0');
};

export const useInvoices = () => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [nextNumber, setNextNumber] = useState(27);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      setInvoices(parsed);
      if (parsed.length > 0) {
        const maxNum = Math.max(...parsed.map((inv: Invoice) => 
          parseInt(inv.invoiceNumber, 10)
        ));
        setNextNumber(maxNum + 1);
      }
    }
  }, []);

  const saveInvoices = (newInvoices: Invoice[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newInvoices));
    setInvoices(newInvoices);
  };

  const addInvoice = (invoice: Omit<Invoice, 'id' | 'invoiceNumber' | 'createdAt'>) => {
    const newInvoice: Invoice = {
      ...invoice,
      id: crypto.randomUUID(),
      invoiceNumber: generateInvoiceNumber(nextNumber - 1),
      createdAt: new Date().toISOString(),
    };
    const updated = [...invoices, newInvoice];
    saveInvoices(updated);
    setNextNumber(prev => prev + 1);
    return newInvoice;
  };

  const updateInvoice = (id: string, updates: Partial<Invoice>) => {
    const updated = invoices.map(inv => 
      inv.id === id ? { ...inv, ...updates } : inv
    );
    saveInvoices(updated);
  };

  const deleteInvoice = (id: string) => {
    const updated = invoices.filter(inv => inv.id !== id);
    saveInvoices(updated);
  };

  const getStats = (): DashboardStats => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const totalInvoiced = invoices
      .filter(inv => inv.documentType === 'facture')
      .reduce((sum, inv) => sum + inv.total, 0);

    const unpaidInvoices = invoices
      .filter(inv => inv.paymentStatus === 'unpaid')
      .reduce((sum, inv) => sum + inv.total, 0);

    const monthlyRevenue = invoices
      .filter(inv => {
        const date = new Date(inv.createdAt);
        return date.getMonth() === currentMonth && 
               date.getFullYear() === currentYear &&
               inv.paymentStatus === 'paid';
      })
      .reduce((sum, inv) => sum + inv.total, 0);

    return {
      totalInvoiced,
      unpaidInvoices,
      monthlyRevenue,
      totalDocuments: invoices.length,
    };
  };

  const getNextInvoiceNumber = () => generateInvoiceNumber(nextNumber - 1);

  return {
    invoices,
    addInvoice,
    updateInvoice,
    deleteInvoice,
    getStats,
    getNextInvoiceNumber,
  };
};
