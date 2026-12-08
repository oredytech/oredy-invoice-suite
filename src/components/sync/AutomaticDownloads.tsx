import { useEffect, useRef } from 'react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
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
import { beginDownloads } from '@/lib/downloadProgress';
import { loadLocalFirst } from '@/lib/localFirst';
import { readRentalRows, refreshRentalRows, type RentalTable } from '@/lib/rentalLocalStore';

const MODULES = ['invoices', 'templates', 'profile', 'clients', 'products', 'debts', 'subscriptions', 'services', 'contracts', 'expenses', 'fixed-charges', 'tenant-rentals', 'landlord'];
const RENTAL_TABLES: RentalTable[] = ['properties', 'leases', 'rent_payments', 'property_inspections', 'rental_applications'];

/** One persistent downloader reuses the same mappers and pending-aware merges as pages. */
export function AutomaticDownloads() {
  const { user, isOnline } = useOfflineAuth();
  useEffect(() => {
    if (user) beginDownloads(user.id, MODULES);
    else beginDownloads('', []);
  }, [user?.id]);
  const invoices = useOfflineInvoices();
  const templates = useOfflineTemplates();
  const profile = useOfflineProfile();
  const clients = useClients();
  const products = useProducts();
  const debts = useDebts();
  const subscriptions = useSubscriptions();
  const services = useSubscriptionServices();
  const contracts = useContracts();
  const expenses = useExpenses();
  const charges = useFixedCharges();
  const rentals = useTenantRentals();
  const actions = useRef<Array<() => Promise<unknown>>>([]);
  actions.current = [invoices.refetch, templates.refetch, profile.refetch, clients.refetch, products.refetch,
    debts.refetch, subscriptions.refetch, services.refetch, contracts.refetch, expenses.refetch, charges.refetch, rentals.refresh];
  useEffect(() => {
    if (!user || user.isOffline || !isOnline) return;
    const run = () => {
      if (!navigator.onLine) return;
      for (const action of actions.current) void action().catch(() => {});
      void loadLocalFirst({ key: `${user.id}:landlord`,
        readLocal: () => Promise.all(RENTAL_TABLES.map(table => readRentalRows(user.id, table))),
        publish: () => {}, ready: () => {},
        refresh: () => Promise.all(RENTAL_TABLES.map(table => refreshRentalRows(user.id, table))),
      }).catch(() => {});
    };
    run();
    const timer = window.setInterval(run, 60_000);
    const resume = () => { if (document.visibilityState === 'visible') run(); };
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', resume);
    return () => { window.clearInterval(timer); window.removeEventListener('online', run); document.removeEventListener('visibilitychange', resume); };
  }, [user?.id, user?.isOffline, isOnline]);
  return null;
}