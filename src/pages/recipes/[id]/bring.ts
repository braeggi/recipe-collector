import type { APIRoute } from 'astro';
import { bringDeeplink, servingsFromRequest } from '@/lib/bring';
import { isUuid } from '@/lib/recipe/row';

const notFound = () => new Response(null, { status: 404 });

export const POST: APIRoute = async ({ params, request, locals, url, redirect }) => {
  const { id } = params;
  if (!isUuid(id)) return notFound();

  const { data: recipe } = await locals.supabase.from('recipes').select('id, servings, visibility').eq('id', id).maybeSingle();
  if (!recipe) return notFound();

  const requested = await servingsFromRequest(request, recipe.servings);

  let recipeUrl = `${url.origin}/recipes/${recipe.id}`;
  if (recipe.visibility !== 'public') {
    const { data: token, error } = await locals.supabase.rpc('create_bring_link', { recipe: recipe.id });
    if (error || !token) return notFound();
    recipeUrl = `${url.origin}/r/${token}`;
  }

  return redirect(bringDeeplink(recipeUrl, recipe.servings, requested), 303);
};
