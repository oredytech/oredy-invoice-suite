import { expect, it } from 'vitest';
import { canMerge, possibleDuplicate } from '@/lib/clientMerge';
import type { Client } from '@/types/client';
const client = (id: string, name: string, email?: string): Client => ({ id, name, email, userId: 'owner', createdAt: '', updatedAt: '' });
it('aucune fusion sans autorisation', () => expect(canMerge(false, true, 'a', 'b')).toBe(false));
it('autorisation avec deux clients distincts', () => expect(canMerge(true, true, 'a', 'b')).toBe(true));
it('fusion différée hors connexion', () => expect(canMerge(true, false, 'a', 'b')).toBe(false));
it('détecte un doublon par email', () => expect(possibleDuplicate(client('a', 'A', 'client@example.test'), client('b', 'B', 'CLIENT@example.test'))).toBe(true));
it('ne fusionne pas des personnes distinctes', () => expect(possibleDuplicate(client('a', 'A'), client('b', 'B'))).toBe(false));