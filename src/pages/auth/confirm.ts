import type { APIRoute } from 'astro';
import { safeRedirectPath } from '@/lib/auth/redirect';

export const GET: APIRoute = async ({ url, locals, redirect }) => {
  const tokenHash = url.searchParams.get('token_hash');
  if (!tokenHash) return redirect('/login?notice=auth-error', 303);
  const { error } = await locals.supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
  if (error) return redirect('/login?notice=auth-error', 303);
  return redirect(safeRedirectPath(url.searchParams.get('next')), 303);
};
