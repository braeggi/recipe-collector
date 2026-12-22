import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { requireUser } from '@/lib/auth/guard';
import { recipeEditSchema } from '@/lib/recipe/edit-schema';
import type { Json } from '@/lib/supabase/database.types';

export const setVisibility = defineAction({
  accept: 'form',
  input: z.object({ id: z.guid(), visibility: z.enum(['private', 'friends', 'public']) }),
  handler: async ({ id, visibility }, { locals }) => {
    requireUser(locals);
    const { data, error } = await locals.supabase.from('recipes').update({ visibility }).eq('id', id).select('id');
    if (error || !data?.length) throw new ActionError({ code: 'NOT_FOUND', message: 'NOT_FOUND' });
    return { id, visibility };
  },
});

export const update = defineAction({
  accept: 'json',
  input: z.object({ id: z.guid(), recipe: recipeEditSchema }),
  handler: async ({ id, recipe }, { locals }) => {
    const user = requireUser(locals);
    const { data, error } = await locals.supabase
      .from('recipes')
      .update({
        ...recipe,
        ingredients: recipe.ingredients as unknown as NonNullable<Json>,
        instructions: recipe.instructions as unknown as NonNullable<Json>,
      })
      .eq('id', id)
      .eq('owner_id', user.id)
      .select('id');
    if (error) {
      console.error('[recipe] update failed', error.message);
      throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'UPDATE_FAILED' });
    }
    if (!data.length) throw new ActionError({ code: 'NOT_FOUND', message: 'NOT_FOUND' });
    return { id };
  },
});

export const remove = defineAction({
  accept: 'form',
  input: z.object({ id: z.guid() }),
  handler: async ({ id }, { locals }) => {
    requireUser(locals);
    const { data, error } = await locals.supabase.from('recipes').delete().eq('id', id).select('id');
    if (error || !data?.length) throw new ActionError({ code: 'NOT_FOUND', message: 'NOT_FOUND' });
    return { deleted: true };
  },
});
