import type { AppSupabaseClient } from '@/lib/supabase/server';

type ProfileLite = { id: string; display_name: string; avatar_url: string | null };

export type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
  requester: ProfileLite | null;
  addressee: ProfileLite | null;
};

export type FriendEntry = { friendshipId: string; userId: string; displayName: string; avatarUrl: string | null };
export type GroupedFriendships = { incoming: FriendEntry[]; outgoing: FriendEntry[]; friends: FriendEntry[] };

const collator = new Intl.Collator('de-CH');

function counterpart(row: FriendshipRow, userId: string): FriendEntry {
  const other = row.requester_id === userId ? row.addressee : row.requester;
  return {
    friendshipId: row.id,
    userId: row.requester_id === userId ? row.addressee_id : row.requester_id,
    displayName: other?.display_name ?? '',
    avatarUrl: other?.avatar_url ?? null,
  };
}

const byName = (a: FriendEntry, b: FriendEntry) => collator.compare(a.displayName, b.displayName);

export function groupFriendships(rows: FriendshipRow[], userId: string): GroupedFriendships {
  const pending = rows.filter((row) => row.status === 'pending');
  return {
    incoming: pending.filter((row) => row.addressee_id === userId).map((row) => counterpart(row, userId)).sort(byName),
    outgoing: pending.filter((row) => row.requester_id === userId).map((row) => counterpart(row, userId)).sort(byName),
    friends: rows.filter((row) => row.status === 'accepted').map((row) => counterpart(row, userId)).sort(byName),
  };
}

export async function fetchFriendships(supabase: AppSupabaseClient, userId: string): Promise<GroupedFriendships> {
  const { data, error } = await supabase
    .from('friendships')
    .select(
      'id, requester_id, addressee_id, status, requester:profiles!friendships_requester_id_fkey(id, display_name, avatar_url), addressee:profiles!friendships_addressee_id_fkey(id, display_name, avatar_url)',
    );
  if (error) throw error;
  return groupFriendships(data ?? [], userId);
}
