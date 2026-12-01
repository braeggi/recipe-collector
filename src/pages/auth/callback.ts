import type { APIRoute } from 'astro';
import { safeRedirectPath } from '@/lib/auth/redirect';

export const GET: APIRoute = async ({ url, locals, redirect }) => {
  const code = url.searchParams.get('code');
  if (!code) return redirect('/login?notice=auth-error', 303);
  const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
  if (error) return redirect('/login?notice=auth-error', 303);
  return redirect(safeRedirectPath(url.searchParams.get('next')), 303);
};
