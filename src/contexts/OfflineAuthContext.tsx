import { useContext, useEffect, useState, ReactNode, useCallback, useRef, Fragment } from 'react';
import { retainedContext } from './retainedContext';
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
import { flushLocalChanges } from '@/lib/backgroundSync';
import { readCachedCloudSession } from '@/lib/cachedCloudSession';
import { rememberDeviceIdentity, readDeviceIdentity, forgetDeviceIdentity } from '@/lib/deviceIdentity';
import { rememberAccount, forgetAccount } from '@/lib/accountSwitcher';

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
  switchAccount: (email: string, password: string) => Promise<{ error: Error | null }>;
  syncData: () => Promise<void>;
}

const OfflineAuthContext = retainedContext<OfflineAuthContextType>(import.meta.hot?.data);

export function OfflineAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<HybridUser | null>(null);
  const [session, setSession] = useState<HybridSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  const syncingRef = useRef(false);
  const signingOutRef = useRef(false);

  useEffect(() => {
    if (user) rememberAccount(user);
  }, [user?.id, user?.email]);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);

    };

    const handleOffline = () => {
      setIsOnline(false);

    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      setLoading(true);

      // Restore the existing local session before any token refresh can wait on a weak network.
      const cached = await readCachedCloudSession();
      if (cached?.user) {
        rememberDeviceIdentity({ id: cached.user.id, email: cached.user.email || '', created_at: cached.user.created_at });
        setUser({ id: cached.user.id, email: cached.user.email || '', created_at: cached.user.created_at,
          isOffline: (cached.expires_at ?? 0) * 1000 <= Date.now() });
        setSession({ token: cached.access_token, expiresAt: (cached.expires_at ?? 0) * 1000,
          isOffline: (cached.expires_at ?? 0) * 1000 <= Date.now() });
        setLoading(false);
      } else {
        const identity = readDeviceIdentity();
        if (identity) { setUser({ ...identity, isOffline: true }); setLoading(false); }
        const offlineAuth = await getCurrentOfflineSession();
        if (offlineAuth) {
          setUser({ id: offlineAuth.user.id, email: offlineAuth.user.email,
            created_at: new Date(offlineAuth.user.createdAt).toISOString(), isOffline: true });
          setSession({ token: offlineAuth.session.token, expiresAt: offlineAuth.session.expiresAt, isOffline: true });
          setLoading(false);
        }
      }

      // A first-time visitor is not left waiting for a network with no data allowance.
      setLoading(false);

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
            rememberDeviceIdentity({ id: cloudSession.user.id, email: cloudSession.user.email || '', created_at: cloudSession.user.created_at });
            setUser(previous => previous?.id === cloudSession.user.id && !previous.isOffline ? previous : {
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

      if (cached) return;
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
      (event, cloudSession) => {
        if (signingOutRef.current) return;
        if (cloudSession?.user) rememberDeviceIdentity({ id: cloudSession.user.id, email: cloudSession.user.email || '', created_at: cloudSession.user.created_at });
        console.log('Auth event:', event);
        if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
          if (cloudSession?.user) {
            setUser(previous => previous?.id === cloudSession.user.id && !previous.isOffline ? previous : {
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
          setUser(previous => previous?.id === cloudSession.user.id && !previous.isOffline ? previous : {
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
          // A rejected cloud refresh cannot erase access to already downloaded data.
          const identity = readDeviceIdentity();
          setUser(identity ? { ...identity, isOffline: true } : null);
          setSession(null);
        }
        setLoading(false);
      }
    );

    // Periodically check token validity and refresh if needed
    let refreshing = false;
    const renew = async () => {
      if (!navigator.onLine || refreshing || signingOutRef.current) return;
      refreshing = true;
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session || (data.session.expires_at ?? 0) * 1000 < Date.now() + 120000) {
          await supabase.auth.refreshSession();
        }
      } catch { /* The device identity stays available during a network failure. */ }
      finally { refreshing = false; }
    };
    const tokenRefreshInterval = setInterval(() => void renew(), 60000);
    window.addEventListener('online', renew);

    return () => {
      subscription.unsubscribe();
      clearInterval(tokenRefreshInterval);
      window.removeEventListener('online', renew);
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
    signingOutRef.current = false;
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

  const switchAccount = async (email: string, password: string): Promise<{ error: Error | null }> => {
    if (!navigator.onLine) return { error: new Error('Une connexion internet est nécessaire pour changer de compte.') };
    try {
      // Do not fall back to local passwords: the server must verify the selected account.
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error };
      if (!data.user || !data.session) return { error: new Error('Connexion non confirmée. Réessayez.') };
      await logoutOffline();
      rememberDeviceIdentity({ id: data.user.id, email: data.user.email || '' });
      setUser({ id: data.user.id, email: data.user.email || '', created_at: data.user.created_at, isOffline: false });
      setSession({ token: data.session.access_token, expiresAt: (data.session.expires_at ?? 0) * 1000, isOffline: false });
      return { error: null };
    } catch (error) { return { error: error instanceof Error ? error : new Error('Connexion impossible') }; }
  };

  const signOut = async () => {
    signingOutRef.current = true;
    if (user) forgetAccount(user.id);
    forgetDeviceIdentity();
    setUser(null);
    setSession(null);
    try {
      await logoutOffline();
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const syncData = useCallback(async () => {
    if (!user || user.isOffline || !navigator.onLine || syncingRef.current) return;
    syncingRef.current = true;
    setIsSyncing(true);
    try { await flushLocalChanges(user.id, true); }
    finally { syncingRef.current = false; setIsSyncing(false); }
  }, [user?.id, user?.isOffline]);

  useEffect(() => {
    if (!user || user.isOffline) return;
    const sync = async () => {
      if (!navigator.onLine || syncingRef.current) return;
      syncingRef.current = true;
      setIsSyncing(true);
      try { await flushLocalChanges(user.id); }
      finally { syncingRef.current = false; setIsSyncing(false); }
    };
    const interval = window.setInterval(sync, 30_000);
    window.addEventListener('online', sync);
    sync();
    return () => { window.clearInterval(interval); window.removeEventListener('online', sync); };
  }, [user?.id, user?.isOffline]);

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
        switchAccount,
        syncData,
      }}
    >
      <Fragment key={user?.id ?? 'signed-out'}>{children}</Fragment>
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
