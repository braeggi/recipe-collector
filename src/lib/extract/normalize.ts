import { z } from 'astro/zod';
import type { ExtractedRecipe } from '@/lib/recipe/types';
import { ExtractError } from './errors';

const DEFAULT_SERVINGS = 4;

const looseNumber = z.union([z.number(), z.nan()]).nullable().optional();
const looseText = z.string().nullable().optional();

const rawRecipeSchema = z.object({
  title: z.string(),
  description: looseText,
  servings: looseNumber,
  prep_time: looseNumber,
  cook_time: looseNumber,
  total_time: looseNumber,
  difficulty: z.enum(['easy', 'medium', 'hard']).nullable().optional(),
  ingredients: z.array(z.object({ name: z.string(), amount: looseNumber, unit: looseText, note: looseText })),
  instructions: z.array(z.object({ step: looseNumber, text: z.string() })),
  tags: z.array(z.string()).nullable().optional(),
});

function minutes(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

function positiveAmount(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

function servings(value: number | null | undefined): number {
  if (value == null || !Number.isFinite(value) || value < 1) return DEFAULT_SERVINGS;
  return Math.min(99, Math.round(value));
}

function swissSpelling(value: string): string {
  return value.replaceAll('ß', 'ss').replaceAll('ẞ', 'SS');
}

function text(value: string): string {
  return swissSpelling(value.trim());
}

function optionalText(value: string | null | undefined): string | null {
  const trimmed = value ? text(value) : '';
  return trimmed ? trimmed : null;
}

export function normalizeExtractedRecipe(raw: unknown): ExtractedRecipe {
  const parsed = rawRecipeSchema.safeParse(raw);
  if (!parsed.success) throw new ExtractError('AI_FAILED', 'invalid shape');
  const recipe = parsed.data;

  const ingredients = recipe.ingredients
    .map((ingredient) => ({
      name: text(ingredient.name),
      amount: positiveAmount(ingredient.amount),
      unit: optionalText(ingredient.unit),
      note: optionalText(ingredient.note),
    }))
    .filter((ingredient) => ingredient.name.length > 0);
  if (ingredients.length === 0) throw new ExtractError('NOT_A_RECIPE');

  const prepTime = minutes(recipe.prep_time);
  const cookTime = minutes(recipe.cook_time);
  const totalTime = minutes(recipe.total_time) ?? (prepTime !== null && cookTime !== null ? prepTime + cookTime : null);

  return {
    title: text(recipe.title),
    description: optionalText(recipe.description),
    servings: servings(recipe.servings),
    prep_time: prepTime,
    cook_time: cookTime,
    total_time: totalTime,
    difficulty: recipe.difficulty ?? null,
    ingredients,
    instructions: recipe.instructions
      .map((instruction) => text(instruction.text))
      .filter((text) => text.length > 0)
      .map((text, index) => ({ step: index + 1, text })),
    tags: [...new Set((recipe.tags ?? []).map((tag) => text(tag).toLowerCase()).filter(Boolean))],
  };
}
