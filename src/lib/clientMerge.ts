import type { Client } from '@/types/client';

const normalize = (s?: string) => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
export function possibleDuplicate(a: Client, b: Client): boolean {
  if (a.id === b.id) return false;
  const phoneA = (a.phone || '').replace(/\D/g, '');
  const phoneB = (b.phone || '').replace(/\D/g, '');
  return normalize(a.name) === normalize(b.name) ||
    (!!normalize(a.email) && normalize(a.email) === normalize(b.email)) ||
    (phoneA.length >= 8 && phoneA === phoneB);
}
export function canMerge(confirmed: boolean, online: boolean, keep: string, duplicate: string): boolean {
  return confirmed && online && !!keep && !!duplicate && keep !== duplicate;
}