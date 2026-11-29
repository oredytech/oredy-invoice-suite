import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import {
  OfflineUser,
  OfflineSession,
  loginOffline,
  registerOfflineUser,
  getCurrentOfflineSession,
  logoutOffline,
  getOfflineUserByEmail,
  markUserSynced,
} from '@/lib/offlineAuth';
import {
  getLocalUserData,
  saveUserDataLocally,
  getPendingSyncItems,
  removePendingSyncItem,
  markDataAsSynced,
  needsSync,
} from '@/lib/dataSyncManager';
import { toast } from 'sonner';

interface HybridUser {
  id: string;
  email: string;
  created_at?: string;
  isOffline: boolean;
}

interface HybridSession {
  token: string;
  expiresAt: number;
  isOffline: boolean;
}

interface OfflineAuthContextType {
  user: HybridUser | null;
  session: HybridSession | null;
  loading: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  syncData: () => Promise<void>;
}

const OfflineAuthContext = createContext<OfflineAuthContextType | undefined>(undefined);

export function OfflineAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<HybridUser | null>(null);
  const [session, setSession] = useState<HybridSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('Connexion rétablie');
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast.info('Mode hors ligne activé');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync data when coming back online
  useEffect(() => {
    if (isOnline && user) {
      syncData();
    }
  }, [isOnline, user?.id]);

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      setLoading(true);

      // First, try to get cloud session if online
      if (navigator.onLine) {
        try {
          let { data: { session: cloudSession } } = await supabase.auth.getSession();
          
          // If no session or token might be expired, try refreshing
          if (!cloudSession) {
            const { data: refreshData } = await supabase.auth.refreshSession();
            cloudSession = refreshData.session;
          }
          
          if (cloudSession?.user) {
            setUser({
              id: cloudSession.user.id,
              email: cloudSession.user.email || '',
              created_at: cloudSession.user.created_at,
              isOffline: false,
            });
            setSession({
              token: cloudSession.access_token,
              expiresAt: cloudSession.expires_at ? cloudSession.expires_at * 1000 : Date.now() + 3600000,
              isOffline: false,
            });
            setLoading(false);
            return;
          }
        } catch (error) {
          console.log('Cloud auth check failed, trying offline');
        }
      }

      // Try offline session
      try {
        const offlineAuth = await getCurrentOfflineSession();
        if (offlineAuth) {
          setUser({
            id: offlineAuth.user.id,
            email: offlineAuth.user.email,
            created_at: new Date(offlineAuth.user.createdAt).toISOString(),
            isOffline: true,
          });
          setSession({
            token: offlineAuth.session.token,
            expiresAt: offlineAuth.session.expiresAt,
            isOffline: true,
          });
        }
      } catch (error) {
        console.error('Offline auth check failed:', error);
      }

      setLoading(false);
    };

    initAuth();

    // Listen for cloud auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, cloudSession) => {
        console.log('Auth event:', event);
        if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
          if (cloudSession?.user) {
            setUser({
              id: cloudSession.user.id,
              email: cloudSession.user.email || '',
              created_at: cloudSession.user.created_at,
              isOffline: false,
            });
            setSession({
              token: cloudSession.access_token,
              expiresAt: cloudSession.expires_at ? cloudSession.expires_at * 1000 : Date.now() + 3600000,
              isOffline: false,
            });
          }
        } else if (cloudSession?.user) {
          setUser({
            id: cloudSession.user.id,
            email: cloudSession.user.email || '',
            created_at: cloudSession.user.created_at,
            isOffline: false,
          });
          setSession({
            token: cloudSession.access_token,
            expiresAt: cloudSession.expires_at ? cloudSession.expires_at * 1000 : Date.now() + 3600000,
            isOffline: false,
          });
        } else if (event === 'SIGNED_OUT') {
          // Check for offline session
          const offlineAuth = await getCurrentOfflineSession();
          if (!offlineAuth) {
            setUser(null);
            setSession(null);
          }
        }
        setLoading(false);
      }
    );

    // Periodically check token validity and refresh if needed
    const tokenRefreshInterval = setInterval(async () => {
      if (navigator.onLine) {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (!currentSession && user && !user.isOffline) {
          // Token expired and couldn't refresh - force re-auth
          console.log('Session expired, attempting refresh...');
          const { data, error } = await supabase.auth.refreshSession();
          if (error || !data.session) {
            console.log('Refresh failed, signing out');
            setUser(null);
            setSession(null);
            toast.error('Session expirée. Veuillez vous reconnecter.');
          }
        }
      }
    }, 60000); // Check every minute

    return () => {
      subscription.unsubscribe();
      clearInterval(tokenRefreshInterval);
    };
  }, []);

  const signUp = async (email: string, password: string): Promise<{ error: Error | null }> => {
    try {
      if (navigator.onLine) {
        // Try cloud signup first
        const { error: cloudError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });

        if (!cloudError) {
          // Also create offline user for future offline access
          try {
            await registerOfflineUser(email, password);
          } catch (e) {
            // Ignore if offline user already exists
          }
          return { error: null };
        }

        // If cloud fails, try offline
        if (cloudError.message.includes('network') || cloudError.message.includes('fetch')) {
          const offlineUser = await registerOfflineUser(email, password);
          setUser({
            id: offlineUser.id,
            email: offlineUser.email,
            created_at: new Date(offlineUser.createdAt).toISOString(),
            isOffline: true,
          });
          return { error: null };
        }

        return { error: cloudError };
      } else {
        // Offline signup
        const offlineUser = await registerOfflineUser(email, password);
        setUser({
          id: offlineUser.id,
          email: offlineUser.email,
          created_at: new Date(offlineUser.createdAt).toISOString(),
          isOffline: true,
        });
        return { error: null };
      }
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signIn = async (email: string, password: string): Promise<{ error: Error | null }> => {
    try {
      if (navigator.onLine) {
        // Try cloud login first
        const { data, error: cloudError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (!cloudError && data.user) {
          // Create/update offline user for future offline access
          try {
            const existingOffline = await getOfflineUserByEmail(email);
            if (!existingOffline) {
              await registerOfflineUser(email, password);
            }
            await markUserSynced(data.user.id);
          } catch (e) {
            // Ignore offline user creation errors
          }
          return { error: null };
        }

        // If cloud fails due to network, try offline
        if (cloudError?.message.includes('network') || cloudError?.message.includes('fetch')) {
          const { user: offlineUser, session: offlineSession } = await loginOffline(email, password);
          setUser({
            id: offlineUser.id,
            email: offlineUser.email,
            created_at: new Date(offlineUser.createdAt).toISOString(),
            isOffline: true,
          });
          setSession({
            token: offlineSession.token,
            expiresAt: offlineSession.expiresAt,
            isOffline: true,
          });
          return { error: null };
        }

        return { error: cloudError };
      } else {
        // Offline login
        const { user: offlineUser, session: offlineSession } = await loginOffline(email, password);
        setUser({
          id: offlineUser.id,
          email: offlineUser.email,
          created_at: new Date(offlineUser.createdAt).toISOString(),
          isOffline: true,
        });
        setSession({
          token: offlineSession.token,
          expiresAt: offlineSession.expiresAt,
          isOffline: true,
        });
        return { error: null };
      }
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    try {
      if (navigator.onLine) {
        await supabase.auth.signOut();
      }
      await logoutOffline();
      setUser(null);
      setSession(null);
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const syncData = useCallback(async () => {
    if (!user || !navigator.onLine || isSyncing) return;

    setIsSyncing(true);
    try {
      const needsToSync = await needsSync(user.id);
      if (!needsToSync) { setIsSyncing(false); return; }

      const pendingItems = await getPendingSyncItems();

      for (const item of pendingItems) {
        try {
          if (item.type === 'invoice') {
            if (item.action === 'create' || item.action === 'update') {
              await supabase.from('invoices').upsert({
                id: item.data.id, user_id: user.id,
                template_id: item.data.templateId, document_type: item.data.documentType,
                invoice_number: item.data.invoiceNumber, client_name: item.data.clientName,
                client_website: item.data.clientWebsite, client_tva: item.data.clientTVA,
                payment_status: item.data.paymentStatus, currency: item.data.currency,
                invoice_date: item.data.date, payment_method: item.data.paymentMethod,
                note: item.data.note, total: item.data.total,
                advance_amount: item.data.advanceAmount || 0,
              });
              await supabase.from('invoice_items').delete().eq('invoice_id', item.data.id);
              if (item.data.items?.length > 0) {
                await supabase.from('invoice_items').insert(
                  item.data.items.map((i: any, idx: number) => ({
                    invoice_id: item.data.id, designation: i.designation,
                    description: i.description, price_ht: i.priceHT,
                    quantity: i.quantity || 1, sort_order: idx,
                  }))
                );
              }
            } else if (item.action === 'delete') {
              await supabase.from('invoices').update({ deleted_at: new Date().toISOString() }).eq('id', item.data.id);
            }
          } else if (item.type === 'template') {
            if (item.action === 'create' || item.action === 'update') {
              await supabase.from('document_templates').upsert({
                id: item.data.id, user_id: user.id, name: item.data.name,
                document_type: item.data.documentType, logo_url: item.data.logoUrl,
                signature_url: item.data.signatureUrl, primary_color: item.data.primaryColor,
                secondary_color: item.data.secondaryColor, header_bg_color: item.data.headerBgColor,
                accent_color: item.data.accentColor, show_curves: item.data.showCurves,
                show_footer: item.data.showFooter, header_title: item.data.headerTitle,
                footer_website: item.data.footerWebsite, footer_phone: item.data.footerPhone,
                footer_email: item.data.footerEmail, custom_number_prefix: item.data.customNumberPrefix,
                next_invoice_number: item.data.nextInvoiceNumber, logo_size: item.data.logoSize,
                signature_size: item.data.signatureSize, paper_format: item.data.paperFormat,
                is_default: item.data.isDefault,
              });
            } else if (item.action === 'delete') {
              await supabase.from('document_templates').delete().eq('id', item.data.id);
            }
          } else if (item.type === 'profile') {
            await supabase.from('profiles').upsert({
              user_id: user.id, company_name: item.data.companyName,
              company_email: item.data.companyEmail, company_phone: item.data.companyPhone,
              company_website: item.data.companyWebsite,
            }, { onConflict: 'user_id' });
          } else if (item.type === 'client') {
            if (item.action === 'delete') {
              await supabase.from('clients').update({ deleted_at: new Date().toISOString() }).eq('id', item.data.id);
            } else {
              await supabase.from('clients').upsert({
                id: item.data.id, user_id: user.id, name: item.data.name,
                email: item.data.email, phone: item.data.phone, address: item.data.address,
                city: item.data.city, country: item.data.country,
                postal_code: item.data.postalCode, tax_number: item.data.taxNumber,
                website: item.data.website, notes: item.data.notes,
              });
            }
          } else if (item.type === 'product') {
            if (item.action === 'delete') {
              await supabase.from('products').update({ deleted_at: new Date().toISOString() }).eq('id', item.data.id);
            } else {
              await supabase.from('products').upsert({
                id: item.data.id, user_id: user.id, name: item.data.name,
                description: item.data.description, sku: item.data.sku,
                price: item.data.price, currency: item.data.currency,
                quantity_in_stock: item.data.quantityInStock, min_stock_alert: item.data.minStockAlert,
                category: item.data.category, unit: item.data.unit, is_active: item.data.isActive,
                cost_price: item.data.costPrice ?? null, supplier: item.data.supplier ?? null,
              });
            }
          } else if (item.type === 'debt') {
            if (item.data.creditAddition && item.action === 'update') {
              const { error } = await supabase.rpc('add_debt_catalog_amount', {
                p_debt_id: item.data.id, p_operation_id: item.data.creditAddition.operationId, p_item: item.data.creditAddition.item,
              });
              if (error) throw error;
            } else if (item.action === 'create' && item.data.creditItem) {
              const { error } = await supabase.rpc('create_credit_debt', { p_debt: item.data });
              if (error) throw error;
            } else if (item.action === 'delete') {
              await supabase.from('debts').update({ deleted_at: new Date().toISOString() }).eq('id', item.data.id);
            } else {
              await supabase.from('debts').upsert({
                id: item.data.id, user_id: user.id, client_name: item.data.clientName,
                client_id: item.data.clientId, invoice_id: item.data.invoiceId,
                total_amount: item.data.totalAmount, paid_amount: item.data.paidAmount,
                remaining_amount: item.data.remainingAmount, currency: item.data.currency,
                due_date: item.data.dueDate, status: item.data.status, notes: item.data.notes,
                client_whatsapp: item.data.clientWhatsapp, client_email: item.data.clientEmail,
                product_service: item.data.productService,
              });
            }
          } else if (item.type === 'subscription') {
            if (item.action === 'delete') {
              await supabase.from('subscriptions').delete().eq('id', item.data.id);
            } else {
              const { error } = await supabase.from('subscriptions').upsert({
                id: item.data.id, user_id: user.id, client_name: item.data.clientName,
                client_id: item.data.clientId || null, service_name: item.data.serviceName,
                service_instance: item.data.serviceInstance || '',
                frequency: item.data.frequency, amount: item.data.amount, currency: item.data.currency,
                start_date: item.data.startDate, next_due_date: item.data.nextDueDate,
                end_date: item.data.endDate, payment_method: item.data.paymentMethod,
                is_active: item.data.isActive, auto_renew: item.data.autoRenew,
                generated_count: item.data.generatedCount,
                last_generated_at: item.data.lastGeneratedAt,
                updated_at: item.data.updatedAt,
                notes: item.data.notes,
              });
              if (error) throw error;
            }
          } else if (item.type === 'contract') {
            if (item.action === 'delete') {
              await supabase.from('contracts').update({ deleted_at: new Date().toISOString() }).eq('id', item.data.id);
            } else {
              await supabase.from('contracts').upsert({
                id: item.data.id, user_id: user.id, title: item.data.title,
                content: item.data.content, status: item.data.status, currency: item.data.currency,
                total_amount: item.data.totalAmount, start_date: item.data.startDate,
                end_date: item.data.endDate, notes: item.data.notes,
              });
            }
          } else if (item.type === 'subscription_service') {
            if (item.action === 'delete') {
              await supabase.from('subscription_services').delete().eq('id', item.data.id);
            } else {
              await supabase.from('subscription_services').upsert({
                id: item.data.id, user_id: user.id, name: item.data.name,
                description: item.data.description, default_price: item.data.defaultPrice,
                default_currency: item.data.defaultCurrency, default_frequency: item.data.defaultFrequency,
              });
            }
          }

          await removePendingSyncItem(item.id);
        } catch (error) {
          console.error('Sync item failed:', error);
        }
      }

      await markDataAsSynced(user.id);
      toast.success('Synchronisation terminée');
    } catch (error) {
      console.error('Sync failed:', error);
      toast.error('Erreur de synchronisation');
    } finally {
      setIsSyncing(false);
    }
  }, [user, isSyncing]);

  return (
    <OfflineAuthContext.Provider
      value={{
        user,
        session,
        loading,
        isOnline,
        isSyncing,
        signUp,
        signIn,
        signOut,
        syncData,
      }}
    >
      {children}
    </OfflineAuthContext.Provider>
  );
}

export function useOfflineAuth() {
  const context = useContext(OfflineAuthContext);
  if (context === undefined) {
    throw new Error('useOfflineAuth must be used within an OfflineAuthProvider');
  }
  return context;
}
