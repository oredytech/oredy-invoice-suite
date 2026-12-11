export type SavedAccount = { id: string; email: string };
const KEY = 'facelect-saved-accounts';
export function readSavedAccounts(): SavedAccount[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(items)) return [];
    return items.filter((x): x is SavedAccount => typeof x?.id === 'string' && typeof x?.email === 'string')
      .map(({ id, email }) => ({ id, email })).slice(0, 2);
  } catch { return []; }
}
/** Remember identifiers only; authentication always remains with the auth client. */
export function rememberAccount(account: SavedAccount) {
  const others = readSavedAccounts().filter(x => x.id !== account.id);
  localStorage.setItem(KEY, JSON.stringify([{ id: account.id, email: account.email }, ...others].slice(0, 2)));
}
export function forgetAccount(id: string) {
  localStorage.setItem(KEY, JSON.stringify(readSavedAccounts().filter(x => x.id !== id)));
}