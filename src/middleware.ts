import { defineMiddleware } from 'astro:middleware';
import { isProtectedPath } from '@/lib/auth/guard';
import { keepPrefetchedPage } from '@/lib/prefetch-cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createSupabaseServerClient(context);
  const { data } = await supabase.auth.getUser();
  context.locals.supabase = supabase;
  context.locals.user = data.user;

  if (!data.user && isProtectedPath(context.url.pathname)) {
    const target = `${context.url.pathname}${context.url.search}`;
    return context.redirect(`/login?redirect=${encodeURIComponent(target)}`);
  }

  return keepPrefetchedPage(context.request, await next());
});
