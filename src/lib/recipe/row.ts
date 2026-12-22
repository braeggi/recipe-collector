import type { Tables } from '@/lib/supabase/database.types';
import type { Ingredient, Instruction, Nutrition } from './types';

export type RecipeRow = Omit<Tables<'recipes'>, 'can_read_recipe'>;

export function recipeIngredients(recipe: Pick<RecipeRow, 'ingredients'>): Ingredient[] {
  return Array.isArray(recipe.ingredients) ? (recipe.ingredients as unknown as Ingredient[]) : [];
}

export function recipeInstructions(recipe: Pick<RecipeRow, 'instructions'>): Instruction[] {
  return Array.isArray(recipe.instructions) ? (recipe.instructions as unknown as Instruction[]) : [];
}

export function recipeNutrition(recipe: RecipeRow): Nutrition | null {
  const value = recipe.nutrition;
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as unknown as Nutrition) : null;
}

export function jsonLdSource(recipe: RecipeRow) {
  return { ...recipe, ingredients: recipeIngredients(recipe), instructions: recipeInstructions(recipe) };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}
