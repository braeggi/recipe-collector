import type { APIRoute } from 'astro';
import { safeRedirectPath } from '@/lib/auth/redirect';
import type { AppSupabaseClient } from '@/lib/supabase/server';

async function signInFromEmailLink(supabase: AppSupabaseClient, params: URLSearchParams) {
  const code = params.get('code');
  if (code) return supabase.auth.exchangeCodeForSession(code);
  const tokenHash = params.get('token_hash');
  if (tokenHash) return supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
  return null;
}

export const GET: APIRoute = async ({ url, locals, redirect }) => {
  const result = await signInFromEmailLink(locals.supabase, url.searchParams);
  if (!result || result.error) return redirect('/login?notice=auth-error', 303);
  return redirect(safeRedirectPath(url.searchParams.get('next')), 303);
};
