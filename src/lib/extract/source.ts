import type { SourceType } from '@/lib/recipe/types';

export type LinkSourceType = Exclude<SourceType, 'photo'>;

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

export function detectSourceType(url: string): LinkSourceType {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return 'website';
  }
  if (hostMatches(host, 'youtube.com') || hostMatches(host, 'youtu.be')) return 'youtube';
  if (hostMatches(host, 'tiktok.com')) return 'tiktok';
  return 'website';
}
