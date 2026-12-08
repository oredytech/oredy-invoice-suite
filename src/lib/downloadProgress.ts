type TaskState = 'pending' | 'active' | 'done' | 'failed';
export type DownloadSnapshot = { userId: string; active: boolean; percent: number; failed: number; completed: boolean };
let userId = '';
const tasks = new Map<string, TaskState>();
const listeners = new Set<() => void>();
let snapshot: DownloadSnapshot = { userId: '', active: false, percent: 0, failed: 0, completed: false };
function emit() {
  const values = [...tasks.values()];
  const done = values.filter(v => v === 'done').length;
  snapshot = { userId, active: values.includes('active'), percent: values.length ? Math.floor(done / values.length * 100) : 0,
    failed: values.filter(v => v === 'failed').length, completed: values.length > 0 && done === values.length };
  listeners.forEach(fn => fn());
}
export function beginDownloads(owner: string, keys: string[]) {
  userId = owner; tasks.clear(); keys.forEach(key => tasks.set(`${owner}:${key}`, 'pending')); emit();
}
export function reportDownload(key: string, state: TaskState) {
  if (!tasks.has(key)) return;
  tasks.set(key, state); emit();
}
export const getDownloadSnapshot = () => snapshot;
export function subscribeDownloads(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }