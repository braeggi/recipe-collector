import type { APIRoute } from 'astro';
import { safeRedirectPath } from '@/lib/auth/redirect';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST: APIRoute = async ({ request, locals, url, redirect }) => {
  const form = await request.formData();
  const next = safeRedirectPath(form.get('redirect')?.toString());
  const email = form.get('email')?.toString().trim() ?? '';
  const nextQuery = `redirect=${encodeURIComponent(next)}`;

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return redirect(`/login?error=email&${nextQuery}`, 303);

  const { error } = await locals.supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${url.origin}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  return redirect(`/login?notice=${error ? 'auth-error' : 'link-sent'}&${nextQuery}`, 303);
};
