import type { ImportedRecipe } from '@/lib/recipe/types';
import { extractRecipeFromPhotosWithAi } from './ai';
import { ExtractError } from './errors';
import { normalizeExtractedRecipe } from './normalize';
import { MAX_BOOK_TITLE_LENGTH, MAX_PHOTO_BYTES, MAX_PHOTOS } from './photo-limits';

export type PhotoUpload = { photos: string[]; bookTitle: string | null };

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];

async function jpegDataUrl(entry: FormDataEntryValue): Promise<string> {
  if (typeof entry === 'string' || entry.size > MAX_PHOTO_BYTES) throw new ExtractError('INVALID_PHOTO');
  const bytes = Buffer.from(await entry.arrayBuffer());
  if (!JPEG_SIGNATURE.every((byte, index) => bytes[index] === byte)) throw new ExtractError('INVALID_PHOTO');
  return `data:image/jpeg;base64,${bytes.toString('base64')}`;
}

export async function readPhotoUpload(form: FormData): Promise<PhotoUpload> {
  const entries = form.getAll('photos');
  if (entries.length === 0 || entries.length > MAX_PHOTOS) throw new ExtractError('INVALID_PHOTO');
  const bookTitle = String(form.get('bookTitle') ?? '').trim();
  if (bookTitle.length > MAX_BOOK_TITLE_LENGTH) throw new ExtractError('INVALID_PHOTO');
  return { photos: await Promise.all(entries.map(jpegDataUrl)), bookTitle: bookTitle || null };
}

export async function extractRecipeFromPhotos({ photos, bookTitle }: PhotoUpload, beforeAiCall: () => Promise<void>): Promise<ImportedRecipe> {
  await beforeAiCall();
  const recipe = normalizeExtractedRecipe(await extractRecipeFromPhotosWithAi(photos));
  return {
    ...recipe,
    title: recipe.title || 'Rezept',
    nutrition: null,
    source_url: null,
    source_title: bookTitle,
    source_type: 'photo',
    image_url: null,
  };
}
