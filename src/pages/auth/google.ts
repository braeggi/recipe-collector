import type { APIRoute } from 'astro';
import { safeRedirectPath } from '@/lib/auth/redirect';

export const POST: APIRoute = async ({ request, locals, url, redirect }) => {
  const form = await request.formData();
  const next = safeRedirectPath(form.get('redirect')?.toString());
  const { data, error } = await locals.supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${url.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return redirect('/login?notice=auth-error', 303);
  return redirect(data.url, 303);
};
