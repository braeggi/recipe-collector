import type { APIRoute } from 'astro';
import { bringDeeplink, servingsFromRequest } from '@/lib/bring';
import { isUuid } from '@/lib/recipe/row';

export const POST: APIRoute = async ({ params, request, locals, url, redirect }) => {
  const { token } = params;
  if (!isUuid(token)) return new Response(null, { status: 404 });

  const { data } = await locals.supabase.rpc('get_recipe_by_bring_token', { token });
  const recipe = data?.[0];
  if (!recipe) return new Response(null, { status: 404 });

  const requested = await servingsFromRequest(request, recipe.servings);
  return redirect(bringDeeplink(`${url.origin}/r/${token}`, recipe.servings, requested), 303);
};
