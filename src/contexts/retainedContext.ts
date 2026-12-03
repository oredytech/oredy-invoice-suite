import { createContext, type Context } from 'react';

/** Keep the context object (not credentials) when Vite re-evaluates its module. */
export function retainedContext<T>(data: { context?: Context<T | undefined> } | undefined): Context<T | undefined> {
  if (data?.context) return data.context;
  const context = createContext<T | undefined>(undefined);
  if (data) data.context = context;
  return context;
}