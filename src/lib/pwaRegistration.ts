import { registerSW } from 'virtual:pwa-register';

export function isPreviewContext(hostname: string, framed: boolean, prod: boolean, disabled: boolean) {
  const host = hostname.toLowerCase();
  const platformDomain = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  return !prod || framed || disabled ||
    (platformDomain && /^(?:(?:id-preview|preview)(?:-[a-z0-9]+)?--.+|project--.+-dev)$/.test(host.split('.')[0])) ||
    /(^|\.)(lovableproject\.com|lovableproject-dev\.com|beta\.lovable\.dev)$/.test(host);
}

export async function registerAppWorker() {
  if (!('serviceWorker' in navigator)) return;
  const refused = isPreviewContext(window.location.hostname, window.self !== window.top,
    import.meta.env.PROD, new URLSearchParams(window.location.search).get('sw') === 'off');
  if (refused) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.filter(r => [r.active, r.waiting, r.installing]
      .some(w => w && new URL(w.scriptURL).pathname === '/sw.js')).map(r => r.unregister()));
    return;
  }
  // Updates take effect on the next visit, never by reloading an active form.
  registerSW({ immediate: true, onOfflineReady: () => {
    // All navigations share a network-first shell, including pages never visited before.
    void (async () => {
      const response = await fetch('/index.html');
      if (response.ok) await (await caches.open('facelect-pages')).put('/index.html', response);
    })().catch(() => {});
  } });
}