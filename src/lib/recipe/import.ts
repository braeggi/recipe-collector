import type { User } from '@supabase/supabase-js';
import { ExtractError, type ExtractErrorCode } from '@/lib/extract/errors';
import type { Json } from '@/lib/supabase/database.types';
import type { AppSupabaseClient } from '@/lib/supabase/server';
import type { ImportedRecipe } from './types';

export type RecipeExtraction = (beforeAiCall: () => Promise<void>) => Promise<ImportedRecipe>;
export type ImportResult = { ok: true; id: string } | { ok: false; code: ExtractErrorCode };

function quotaError(message: string): ExtractError {
  return new ExtractError(message.includes('QUOTA_EXCEEDED') ? 'QUOTA_EXCEEDED' : 'AI_FAILED', message);
}

export async function importRecipeForUser(supabase: AppSupabaseClient, user: User, extract: RecipeExtraction): Promise<ImportResult> {
  try {
    const recipe = await extract(async () => {
      const { error } = await supabase.rpc('consume_import_quota');
      if (error) throw quotaError(error.message);
    });

    const { data, error } = await supabase
      .from('recipes')
      .insert({
        owner_id: user.id,
        title: recipe.title,
        description: recipe.description,
        image_url: recipe.image_url,
        source_url: recipe.source_url,
        source_title: recipe.source_title,
        source_type: recipe.source_type,
        servings: recipe.servings,
        prep_time: recipe.prep_time,
        cook_time: recipe.cook_time,
        total_time: recipe.total_time,
        difficulty: recipe.difficulty,
        ingredients: recipe.ingredients as unknown as NonNullable<Json>,
        instructions: recipe.instructions as unknown as NonNullable<Json>,
        tags: recipe.tags,
        nutrition: recipe.nutrition as unknown as Json,
        visibility: 'private',
      })
      .select('id')
      .single();
    if (error) throw new ExtractError('AI_FAILED', `insert: ${error.message}`);
    return { ok: true, id: data.id };
  } catch (error) {
    if (error instanceof ExtractError) {
      if (error.code === 'AI_FAILED') console.error('[import] failed', error.message);
      return { ok: false, code: error.code };
    }
    console.error('[import] unexpected', error instanceof Error ? error.message : error);
    return { ok: false, code: 'AI_FAILED' };
  }
}
