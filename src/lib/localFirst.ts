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
    refresh = options.refresh().finally(() => refreshes.delete(options.key));
    refreshes.set(options.key, refresh);
  }
  // Re-read storage rather than publishing an older response over local edits.
  void refresh.then(async () => options.publish(await options.readLocal())).catch(() => {
    // Cached data stays usable; the next background refresh retries silently.
  });
}

export function networkSignal(): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(10_000);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 10_000);
  return controller.signal;
}