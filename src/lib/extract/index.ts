import type { ImportedRecipe, Nutrition } from '@/lib/recipe/types';
import { extractRecipeWithAi } from './ai';
import { ExtractError } from './errors';
import { normalizeExtractedRecipe } from './normalize';
import { detectSourceType, type LinkSourceType } from './source';
import { readTikTok } from './tiktok';
import { readWebsite } from './website';
import { readYouTube } from './youtube';

type SourceContent = { content: string; title: string; image: string | null; nutrition: Nutrition | null };

async function readSource(url: string, sourceType: LinkSourceType): Promise<SourceContent> {
  if (sourceType === 'website') return readWebsite(url);
  const video = sourceType === 'youtube' ? await readYouTube(url) : await readTikTok(url);
  const label = sourceType === 'youtube' ? 'Description' : 'Caption';
  return { content: `Title: ${video.title}\n\n${label}:\n${video.description}`, title: video.title, image: video.thumbnail, nutrition: null };
}

function parseUrl(value: string): string {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocol');
    return url.toString();
  } catch {
    throw new ExtractError('INVALID_URL');
  }
}

export async function extractRecipe(value: string, beforeAiCall: () => Promise<void>): Promise<ImportedRecipe> {
  const url = parseUrl(value);
  const sourceType = detectSourceType(url);
  const source = await readSource(url, sourceType);
  await beforeAiCall();
  const recipe = normalizeExtractedRecipe(await extractRecipeWithAi(source.content, sourceType));
  return {
    ...recipe,
    title: recipe.title || source.title || 'Rezept',
    nutrition: source.nutrition,
    source_url: url,
    source_title: null,
    source_type: sourceType,
    image_url: source.image && /^https?:\/\//.test(source.image) ? source.image : null,
  };
}
