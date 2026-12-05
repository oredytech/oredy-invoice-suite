import type { Session } from '@supabase/supabase-js';
import { brokeredPreviewStorage } from '@/integrations/supabase/previewAuthStorage';

/** Read the auth client's existing storage, without refreshing or duplicating credentials. */
export async function readCachedCloudSession(): Promise<Session | null> {
  try {
    const hostname = new URL(import.meta.env.VITE_SUPABASE_URL).hostname;
    const raw = await brokeredPreviewStorage()?.getItem(`sb-${hostname.split('.')[0]}-auth-token`);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!value?.user?.id || typeof value.access_token !== 'string' || typeof value.refresh_token !== 'string') return null;
    return value as Session;
  } catch { return null; }
}