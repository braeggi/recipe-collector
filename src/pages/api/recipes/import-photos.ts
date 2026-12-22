import type { APIRoute } from 'astro';
import { extractRecipeFromPhotos, readPhotoUpload } from '@/lib/extract/photos';
import { importRecipeForUser } from '@/lib/recipe/import';

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return json({ code: 'UNAUTHORIZED' }, 401);

  const form = await request.formData().catch(() => null);
  const upload = form && (await readPhotoUpload(form).catch(() => null));
  if (!upload) return json({ code: 'INVALID_PHOTO' }, 400);

  const result = await importRecipeForUser(locals.supabase, locals.user, (beforeAiCall) => extractRecipeFromPhotos(upload, beforeAiCall));
  return result.ok ? json({ id: result.id }, 201) : json({ code: result.code }, 422);
};
