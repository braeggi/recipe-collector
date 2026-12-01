import type { IconName } from '@/components/ui/Icon.astro';

export type NavKey = 'recipes' | 'new' | 'friends';

export const navItems: { key: NavKey; href: string; label: string; icon: IconName }[] = [
  { key: 'recipes', href: '/recipes', label: 'Rezepte', icon: 'book' },
  { key: 'new', href: '/recipes/new', label: 'Importieren', icon: 'plus' },
  { key: 'friends', href: '/friends', label: 'Freunde', icon: 'users' },
];
