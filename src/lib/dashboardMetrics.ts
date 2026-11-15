import type { Invoice } from '@/types/invoice';
import type { Expense } from '@/hooks/useExpenses';
import { amountDue } from '@/lib/invoiceAdvance';

export function dashboardMetrics(invoices: Invoice[], expenses: Expense[], value: (amount: number, currency: string) => number, now = new Date()) {
  const monthDate = (d: string) => {
    const date = new Date(d);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  };
  const bills = invoices.filter(i => i.documentType === 'facture' && i.paymentStatus !== 'cancelled');
  const sum = (items: Invoice[]) => items.reduce((total, i) => total + value(i.total, i.currency), 0);
  const totalExpenses = expenses.reduce((total, e) => total + value(e.amount, e.currency), 0);
  const revenue = sum(bills.filter(i => i.paymentStatus === 'paid'));
  const monthlyRevenue = sum(bills.filter(i => i.paymentStatus === 'paid' && monthDate(i.date)));
  const monthlyExpenses = expenses.filter(e => monthDate(e.expenseDate)).reduce((total, e) => total + value(e.amount, e.currency), 0);
  return {
    totalInvoiced: sum(bills), unpaidInvoices: bills.reduce((total, i) => total + value(amountDue(i), i.currency), 0),
    monthlyRevenue, totalExpenses, netProfit: revenue - totalExpenses,
    monthlyProfit: monthlyRevenue - monthlyExpenses, totalDocuments: invoices.length,
  };
}