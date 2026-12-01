import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { requireUser } from '@/lib/auth/guard';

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
