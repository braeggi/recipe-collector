import { ActionError } from 'astro:actions';
import type { User } from '@supabase/supabase-js';

const PROTECTED_PATHS = new Set(['/recipes', '/recipes/new', '/friends']);

export function isProtectedPath(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PROTECTED_PATHS.has(normalized);
}

export function requireUser(locals: App.Locals): User {
  if (!locals.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'UNAUTHORIZED' });
  return locals.user;
}
