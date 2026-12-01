import { ExtractError } from './errors';

const MIN_LENGTH = { youtube: 100, tiktok: 50 } as const;

const LINK_ELSEWHERE_PHRASES = {
  youtube: ['recipe in bio', 'link in bio', 'full recipe in comments', 'recipe link below', 'rezept in der bio', 'rezept im link'],
  tiktok: ['recipe in bio', 'link in bio', 'full recipe', 'recipe below', 'rezept in der bio', 'rezept im link'],
} as const;

export function assertVideoHasRecipe(description: string, sourceType: 'youtube' | 'tiktok'): void {
  if (description.trim().length < MIN_LENGTH[sourceType]) {
    throw new ExtractError('INSUFFICIENT_CONTENT', 'description too short');
  }
  const lower = description.toLowerCase();
  if (LINK_ELSEWHERE_PHRASES[sourceType].some((phrase) => lower.includes(phrase))) {
    throw new ExtractError('INSUFFICIENT_CONTENT', 'recipe linked elsewhere');
  }
}
