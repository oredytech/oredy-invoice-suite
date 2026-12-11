import { beforeEach, describe, expect, it } from 'vitest';
import { readSavedAccounts, rememberAccount, forgetAccount } from '@/lib/accountSwitcher';
describe('two account identifiers', () => {
  beforeEach(() => localStorage.clear());
  it('remembers at most two accounts', () => { for (const id of ['a', 'b', 'c']) rememberAccount({ id, email: `${id}@example.com` }); expect(readSavedAccounts().map(x => x.id)).toEqual(['c', 'b']); });
  it('never duplicates an account', () => { rememberAccount({ id: 'a', email: 'a@example.com' }); rememberAccount({ id: 'a', email: 'new@example.com' }); expect(readSavedAccounts()).toEqual([{ id: 'a', email: 'new@example.com' }]); });
  it('forgets explicitly logged-out account only', () => { rememberAccount({ id: 'a', email: 'a@example.com' }); rememberAccount({ id: 'b', email: 'b@example.com' }); forgetAccount('a'); expect(readSavedAccounts()).toEqual([{ id: 'b', email: 'b@example.com' }]); });
  it('does not store passwords or cloud credentials', () => { rememberAccount({ id: 'a', email: 'a@example.com', password: 'private', access_token: 'private' } as { id: string; email: string }); expect(localStorage.getItem('facelect-saved-accounts')).not.toContain('private'); });
});