import { reportDownload } from './downloadProgress';
/** Local reads alone control readiness; a mobile data signal does not prove internet access. */
const refreshes = new Map<string, Promise<unknown>>();
export async function loadLocalFirst<T>(options: {
  key: string;
  readLocal: () => Promise<T>;
  publish: (data: T) => void;
  ready: () => void;
  refresh?: () => Promise<unknown>;
}): Promise<void> {
  try {
    options.publish(await options.readLocal());
  } finally {
    options.ready();
  }
  if (!options.refresh) return;
  let refresh = refreshes.get(options.key);
  if (!refresh) {
    reportDownload(options.key, 'active');
    refresh = options.refresh().then(value => {
      reportDownload(options.key, 'done');
      window.dispatchEvent(new CustomEvent('facelect-cache-updated', { detail: options.key }));
      return value;
    }, error => { reportDownload(options.key, 'failed'); throw error; }).finally(() => refreshes.delete(options.key));
    refreshes.set(options.key, refresh);
  }
  // Re-read storage rather than publishing an older response over local edits.
  void refresh.then(async () => options.publish(await options.readLocal())).catch(() => {
    // Cached data stays usable; the next background refresh retries silently.
  });
}

/** Other mounted views reread the device, without launching another network request. */
export function watchLocalCache(key: string, read: () => Promise<unknown>, publish: (data: any) => void) {
  const listener = (event: Event) => {
    if ((event as CustomEvent<string>).detail === key) void read().then(publish).catch(() => {});
  };
  window.addEventListener('facelect-cache-updated', listener);
  return () => window.removeEventListener('facelect-cache-updated', listener);
}

export function networkSignal(): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(10_000);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 10_000);
  return controller.signal;
}