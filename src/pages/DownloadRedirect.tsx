import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, AlertCircle, Download } from 'lucide-react';

/** Only follow links to FACELECT's own document storage. */
function isTrustedDocumentUrl(value: string): boolean {
  try {
    const target = new URL(value);
    const storage = new URL((import.meta as any).env.VITE_SUPABASE_URL);
    return target.protocol === 'https:' && target.origin === storage.origin
      && target.pathname.startsWith('/storage/v1/object/public/user-assets/');
  } catch {
    return false;
  }
}

export default function DownloadRedirect() {
  const { token } = useParams<{ token: string }>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'expired' | 'error'>('loading');
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!token) { setStatus('error'); return; }
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('pdf-redirect', {
          body: { t: token },
          method: 'GET' as any,
        });
        // Fallback: invoke with query param via fetch since SDK may not pass GET params well
        let resolved = (data as any)?.url as string | undefined;
        if (!resolved) {
          const projectId = (import.meta as any).env.VITE_SUPABASE_PROJECT_ID;
          const supabaseUrl = (import.meta as any).env.VITE_SUPABASE_URL;
          const base = supabaseUrl || (projectId ? `https://${projectId}.supabase.co` : '');
          const res = await fetch(`${base}/functions/v1/pdf-redirect?t=${encodeURIComponent(token)}`, {
            headers: {
              apikey: (import.meta as any).env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
            },
          });
          if (res.status === 410) { setStatus('expired'); return; }
          if (!res.ok) { setStatus('error'); return; }
          const j = await res.json();
          resolved = j.url;
        }
        if (resolved && !isTrustedDocumentUrl(resolved)) resolved = undefined;
        if (resolved) {
          setUrl(resolved);
          setStatus('ready');
          // Auto-redirect
          window.location.replace(resolved);
        } else {
          setStatus('error');
        }
      } catch (e) {
        console.error(e);
        setStatus('error');
      }
    })();
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-emerald-50 p-6">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
        {status === 'loading' && (
          <>
            <Loader2 className="w-12 h-12 mx-auto text-primary animate-spin mb-4" />
            <h1 className="text-xl font-semibold mb-2">Préparation du téléchargement…</h1>
            <p className="text-muted-foreground text-sm">Veuillez patienter.</p>
          </>
        )}
        {status === 'ready' && url && (
          <>
            <Download className="w-12 h-12 mx-auto text-emerald-500 mb-4" />
            <h1 className="text-xl font-semibold mb-2">Votre document est prêt</h1>
            <p className="text-muted-foreground text-sm mb-4">Le téléchargement démarre automatiquement.</p>
            <a href={url} className="inline-block bg-gradient-to-r from-blue-500 to-emerald-500 text-white px-6 py-3 rounded-xl font-medium">
              Télécharger
            </a>
          </>
        )}
        {status === 'expired' && (
          <>
            <AlertCircle className="w-12 h-12 mx-auto text-amber-500 mb-4" />
            <h1 className="text-xl font-semibold mb-2">Lien expiré</h1>
            <p className="text-muted-foreground text-sm">Ce lien a expiré (validité 7 jours). Demandez un nouveau lien à l'expéditeur.</p>
          </>
        )}
        {status === 'error' && (
          <>
            <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
            <h1 className="text-xl font-semibold mb-2">Lien introuvable</h1>
            <p className="text-muted-foreground text-sm">Ce lien est invalide ou a été supprimé.</p>
          </>
        )}
      </div>
    </div>
  );
}