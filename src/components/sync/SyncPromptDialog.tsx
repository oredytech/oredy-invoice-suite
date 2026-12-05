import { useEffect } from 'react';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineTemplates } from '@/hooks/useOfflineTemplates';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { useClients } from '@/hooks/useClients';
import { useProducts } from '@/hooks/useProducts';
import { useDebts } from '@/hooks/useDebts';
import { useSubscriptions } from '@/hooks/useSubscriptions';
import { useSubscriptionServices } from '@/hooks/useSubscriptionServices';
import { useContracts } from '@/hooks/useContracts';
import { useExpenses } from '@/hooks/useExpenses';
import { useFixedCharges } from '@/hooks/useFixedCharges';
import { useTenantRentals } from '@/hooks/useTenantRentals';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { refreshRentalRows } from '@/lib/rentalLocalStore';

/** Warm the device caches silently; no synchronization prompt or blocking screen. */
export function SyncPromptDialog() {
  const { user, isOnline } = useOfflineAuth();
  useTenantRentals();
  const { refetch: invoices } = useOfflineInvoices();
  const { refetch: templates } = useOfflineTemplates();
  const { refetch: profile } = useOfflineProfile();
  const { refetch: clients } = useClients();
  const { refetch: products } = useProducts();
  const { refetch: debts } = useDebts();
  const { refetch: subscriptions } = useSubscriptions();
  const { refetch: services } = useSubscriptionServices();
  const { refetch: contracts } = useContracts();
  const { refetch: expenses } = useExpenses();
  const { refetch: charges } = useFixedCharges();
  useEffect(() => {
    if (!user || user.isOffline || !isOnline) return;
    const refresh = () => { void Promise.allSettled(['properties', 'leases', 'rent_payments', 'property_inspections', 'rental_applications'].map(table => refreshRentalRows(user.id, table as Parameters<typeof refreshRentalRows>[1]))); };
    refresh();
    const interval = window.setInterval(refresh, 120_000);
    return () => window.clearInterval(interval);
  }, [user?.id, user?.isOffline, isOnline]);
  useEffect(() => {
    const refresh = () => { void Promise.allSettled([invoices(), templates(), profile(), clients(), products(), debts(), subscriptions(), services(), contracts(), expenses(), charges()]); };
    const interval = window.setInterval(refresh, 120_000);
    window.addEventListener('online', refresh);
    return () => { window.clearInterval(interval); window.removeEventListener('online', refresh); };
  }, [invoices, templates, profile, clients, products, debts, subscriptions, services, contracts, expenses, charges]);
  return null;
}
