/** Drafts are account-scoped and saved synchronously before a mobile tab can be suspended. */
export function readLocalDraft<T>(userId: string, name: string): T | null {
  try {
    const raw = localStorage.getItem(`draft:${userId}:${name}`);
    return raw ? JSON.parse(raw) as T : null;
  } catch { return null; }
}

export function writeLocalDraft<T>(userId: string, name: string, value: T): void {
  localStorage.setItem(`draft:${userId}:${name}`, JSON.stringify(value));
}

export function removeLocalDraft(userId: string, name: string): void {
  localStorage.removeItem(`draft:${userId}:${name}`);
}