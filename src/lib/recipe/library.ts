import type { AppSupabaseClient } from '@/lib/supabase/server';
import type { Visibility } from './types';

export type LibraryScope = 'all' | 'mine' | 'friends' | 'public';
export type LibraryTime = 15 | 30 | 60;
export type LibraryFilters = { scope: LibraryScope; q: string; time: LibraryTime | null; tag: string | null; page: number };

export type RecipeCardData = {
  id: string;
  title: string;
  image_url: string | null;
  total_time: number | null;
  visibility: Visibility;
  owner_name: string | null;
  is_own: boolean;
};

export const PAGE_SIZE = 24;
const SCOPES: LibraryScope[] = ['all', 'mine', 'friends', 'public'];
const TIMES: LibraryTime[] = [15, 30, 60];
const DEFAULT_FILTERS: LibraryFilters = { scope: 'all', q: '', time: null, tag: null, page: 1 };

export function parseLibraryFilters(params: URLSearchParams): LibraryFilters {
  const scope = params.get('scope') as LibraryScope;
  const time = Number(params.get('time')) as LibraryTime;
  const page = Number.parseInt(params.get('page') ?? '', 10);
  return {
    scope: SCOPES.includes(scope) ? scope : 'all',
    q: (params.get('q') ?? '').trim().slice(0, 100),
    time: TIMES.includes(time) ? time : null,
    tag: params.get('tag')?.trim() || null,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

export function libraryHref(filters: LibraryFilters, patch: Partial<LibraryFilters>): string {
  const next = { ...filters, ...patch };
  if (!('page' in patch)) next.page = 1;
  const params = new URLSearchParams();
  if (next.scope !== DEFAULT_FILTERS.scope) params.set('scope', next.scope);
  if (next.q) params.set('q', next.q);
  if (next.time) params.set('time', String(next.time));
  if (next.tag) params.set('tag', next.tag);
  if (next.page > 1) params.set('page', String(next.page));
  const query = params.toString();
  return query ? `/recipes?${query}` : '/recipes';
}

export function hasActiveFilters(filters: LibraryFilters): boolean {
  return filters.scope !== 'all' || filters.q !== '' || filters.time !== null || filters.tag !== null;
}

export function libraryRange(page: number): [number, number] {
  return [0, page * PAGE_SIZE];
}

export function tagFilterValue(tag: string): string {
  return `{"${tag.replace(/["\\]/g, (char) => `\\${char}`)}"}`;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

async function friendIds(supabase: AppSupabaseClient, userId: string): Promise<string[]> {
  const { data } = await supabase.from('friendships').select('requester_id, addressee_id').eq('status', 'accepted');
  return (data ?? []).map((row) => (row.requester_id === userId ? row.addressee_id : row.requester_id));
}

export async function fetchLibrary(
  supabase: AppSupabaseClient,
  userId: string,
  filters: LibraryFilters,
): Promise<{ recipes: RecipeCardData[]; hasMore: boolean; total: number }> {
  let query = supabase
    .from('recipes')
    .select('id, title, image_url, total_time, visibility, owner_id, profiles(display_name)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(...libraryRange(filters.page));

  if (filters.scope === 'mine') query = query.eq('owner_id', userId);
  if (filters.scope === 'public') query = query.eq('visibility', 'public');
  if (filters.scope === 'friends') {
    const ids = await friendIds(supabase, userId);
    if (ids.length === 0) return { recipes: [], hasMore: false, total: 0 };
    query = query.in('owner_id', ids);
  }
  if (filters.q) query = query.ilike('search_text', `%${escapeLike(filters.q.toLowerCase())}%`);
  if (filters.time) query = query.lte('total_time', filters.time);
  if (filters.tag) query = query.filter('tags', 'cs', tagFilterValue(filters.tag));

  const { data, error, count } = await query;
  if (error) throw error;

  const rows = data ?? [];
  return {
    total: count ?? rows.length,
    hasMore: rows.length > filters.page * PAGE_SIZE,
    recipes: rows.slice(0, filters.page * PAGE_SIZE).map((row) => ({
      id: row.id,
      title: row.title,
      image_url: row.image_url,
      total_time: row.total_time,
      visibility: row.visibility,
      owner_name: row.profiles?.display_name ?? null,
      is_own: row.owner_id === userId,
    })),
  };
}
