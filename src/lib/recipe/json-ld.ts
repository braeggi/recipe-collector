import type { Ingredient, Instruction } from './types';
import { formatIngredient, isoDuration } from './format';

export type JsonLdRecipeSource = {
  title: string;
  description: string | null;
  image_url: string | null;
  servings: number;
  prep_time: number | null;
  cook_time: number | null;
  total_time: number | null;
  tags: string[];
  ingredients: Ingredient[];
  instructions: Instruction[];
};

export function buildRecipeJsonLd(recipe: JsonLdRecipeSource): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.title,
    image: recipe.image_url ?? undefined,
    description: recipe.description ?? undefined,
    recipeYield: String(recipe.servings),
    prepTime: isoDuration(recipe.prep_time),
    cookTime: isoDuration(recipe.cook_time),
    totalTime: isoDuration(recipe.total_time),
    keywords: recipe.tags.length > 0 ? recipe.tags.join(', ') : undefined,
    recipeIngredient: recipe.ingredients.map((ingredient) => formatIngredient(ingredient)),
    recipeInstructions: recipe.instructions.map((instruction) => ({
      '@type': 'HowToStep',
      position: instruction.step,
      text: instruction.text,
    })),
  };
}

export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
