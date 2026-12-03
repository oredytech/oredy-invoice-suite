import { describe, expect, it } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { useContext, type Context } from 'react';
import { retainedContext } from '@/contexts/retainedContext';

describe('authentication context during preview updates', () => {
  it('connects the updated consumer to the provider mounted before the update', () => {
    const hotData: { context?: Context<{ userId: string } | undefined> } = {};
    const before = retainedContext<{ userId: string }>(hotData);
    const after = retainedContext<{ userId: string }>(hotData);
    function Consumer() {
      const session = useContext(after);
      return <output>{session?.userId ?? 'missing-provider'}</output>;
    }
    render(<before.Provider value={{ userId: 'signed-in-user' }}><Consumer /></before.Provider>);
    expect(screen.getByText('signed-in-user')).toBeInTheDocument();
    expect(after).toBe(before);
    cleanup();
  });

  it('does not create a default session when there is no provider', () => {
    const context = retainedContext<{ userId: string }>(undefined);
    function Consumer() {
      const session = useContext(context);
      return <output>{session === undefined ? 'missing-provider' : session.userId}</output>;
    }
    render(<Consumer />);
    expect(screen.getByText('missing-provider')).toBeInTheDocument();
    cleanup();
  });
});