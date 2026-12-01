import type { User } from '@supabase/supabase-js';
import type { LayoutUser } from '@/layouts/AppLayout.astro';

export function layoutUser(user: User | null): LayoutUser | null {
  if (!user) return null;
  const metadata = user.user_metadata ?? {};
  return {
    displayName: metadata.full_name ?? metadata.name ?? user.email?.split('@')[0] ?? '',
    avatarUrl: metadata.avatar_url ?? null,
  };
}
