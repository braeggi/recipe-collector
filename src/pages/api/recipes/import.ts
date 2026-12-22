import type { APIRoute } from 'astro';
import { extractRecipe } from '@/lib/extract';
import { importRecipeForUser } from '@/lib/recipe/import';

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return json({ code: 'UNAUTHORIZED' }, 401);

  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    return json({ code: 'INVALID_URL' }, 400);
  }
  if (typeof url !== 'string' || url.trim() === '' || url.length > 2048) return json({ code: 'INVALID_URL' }, 400);

  const result = await importRecipeForUser(locals.supabase, locals.user, (beforeAiCall) => extractRecipe(url, beforeAiCall));
  return result.ok ? json({ id: result.id }, 201) : json({ code: result.code }, 422);
};
