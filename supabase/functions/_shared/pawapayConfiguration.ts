// Normalize documented active-conf object/array operation representations.
type Operation = 'DEPOSIT' | 'PAYOUT' | 'REFUND';
type Row = Record<string, unknown>;
const row = (value: unknown): Row | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Row : undefined;

export function operationNames(value: unknown): string[] | null {
  const object = row(value);
  if (object) return Object.keys(object);
  if (!Array.isArray(value)) return null;
  const names = new Set<string>();
  for (const entry of value) {
    if (typeof entry === 'string') { names.add(entry); continue; }
    const item = row(entry);
    if (!item) return null;
    if (typeof item.operationType === 'string') names.add(item.operationType);
    else for (const name of Object.keys(item)) names.add(name);
  }
  return [...names];
}

/** null = unverifiable, false = recognized config without that capability. */
export function configuredOperation(
  config: unknown, country: string, provider: string, operation: Operation, currency?: string,
): boolean | null {
  const root = row(config);
  if (!root || !Array.isArray(root.countries)) return null;
  const countries = root.countries.map(row);
  if (countries.some(c => !c || typeof c.country !== 'string')) return null;
  const c = countries.find(c => c?.country === country);
  if (!c) return false;
  if (!Array.isArray(c.providers)) return null;
  const providers = c.providers.map(row);
  if (providers.some(p => !p || typeof p.provider !== 'string')) return null;
  const p = providers.find(p => p?.provider === provider);
  if (!p) return false;
  if (!Array.isArray(p.currencies)) return null;
  let unknown = false;
  for (const entry of p.currencies) {
    const cur = row(entry);
    if (!cur || typeof cur.currency !== 'string') { unknown = true; continue; }
    if (currency && cur.currency !== currency) continue;
    const operations = operationNames(cur.operationTypes);
    if (!operations) unknown = true;
    else if (operations.includes(operation)) return true;
  }
  return unknown ? null : false;
}