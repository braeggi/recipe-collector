import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { requireUser } from '@/lib/auth/guard';

const UNIQUE_VIOLATION = '23505';

export const request = defineAction({
  accept: 'form',
  input: z.object({ email: z.string().trim().toLowerCase().max(254) }),
  handler: async ({ email }, { locals }) => {
    const user = requireUser(locals);
    if (email === user.email?.toLowerCase()) throw new ActionError({ code: 'BAD_REQUEST', message: 'friend-self' });

    const { data: friendId } = await locals.supabase.rpc('find_user_by_email', { email });
    if (!friendId) throw new ActionError({ code: 'NOT_FOUND', message: 'friend-not-found' });

    const { error } = await locals.supabase.from('friendships').insert({ requester_id: user.id, addressee_id: friendId });
    if (error?.code === UNIQUE_VIOLATION) throw new ActionError({ code: 'CONFLICT', message: 'friend-exists' });
    if (error) throw new ActionError({ code: 'BAD_REQUEST', message: 'friend-not-found' });
    return { notice: 'friend-sent' };
  },
});

export const accept = defineAction({
  accept: 'form',
  input: z.object({ id: z.guid() }),
  handler: async ({ id }, { locals }) => {
    requireUser(locals);
    const { data } = await locals.supabase.from('friendships').update({ status: 'accepted' }).eq('id', id).select('id');
    if (!data?.length) throw new ActionError({ code: 'NOT_FOUND', message: 'friend-not-found' });
    return { notice: 'friend-accepted' };
  },
});

export const remove = defineAction({
  accept: 'form',
  input: z.object({ id: z.guid() }),
  handler: async ({ id }, { locals }) => {
    requireUser(locals);
    const { data } = await locals.supabase.from('friendships').delete().eq('id', id).select('id');
    if (!data?.length) throw new ActionError({ code: 'NOT_FOUND', message: 'friend-not-found' });
    return { notice: 'friend-removed' };
  },
});
