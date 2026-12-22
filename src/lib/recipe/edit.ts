import type { Difficulty, ExtractedRecipe, Ingredient } from './types';

export const EDIT_LIMITS = {
  title: 300,
  description: 5000,
  name: 300,
  unit: 100,
  note: 1000,
  step: 5000,
  tag: 100,
  tags: 50,
  ingredients: 200,
  steps: 200,
  minutes: 100_000,
  servings: 99,
} as const;

export type IngredientDraft = { name: string; amount: string; unit: string; note: string };

export type RecipeDraft = {
  title: string;
  description: string;
  servings: string;
  prepTime: string;
  cookTime: string;
  totalTime: string;
  difficulty: Difficulty | '';
  tags: string;
  ingredients: IngredientDraft[];
  instructions: string[];
};

export type DraftErrors = Record<string, string>;
export type DraftResult = { ok: true; recipe: ExtractedRecipe } | { ok: false; errors: DraftErrors };

export function toRecipeDraft(recipe: ExtractedRecipe): RecipeDraft {
  return {
    title: recipe.title,
    description: recipe.description ?? '',
    servings: String(recipe.servings),
    prepTime: numberText(recipe.prep_time),
    cookTime: numberText(recipe.cook_time),
    totalTime: numberText(recipe.total_time),
    difficulty: recipe.difficulty ?? '',
    tags: recipe.tags.join(', '),
    ingredients: recipe.ingredients.map(({ name, amount, unit, note }) => ({ name, amount: numberText(amount), unit: unit ?? '', note: note ?? '' })),
    instructions: recipe.instructions.map(({ text }) => text),
  };
}

export function parseAmount(input: string): number | null | undefined {
  const value = input.trim().replace(',', '.');
  if (!value) return null;
  const fraction = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(value);
  const amount = fraction ? Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]) : /^\d*\.?\d+$/.test(value) ? Number(value) : NaN;
  return Number.isFinite(amount) && amount > 0 ? amount : undefined;
}

export function parseRecipeDraft(draft: RecipeDraft): DraftResult {
  const errors: DraftErrors = {};

  const title = draft.title.trim();
  if (!title) errors.title = 'Gib einen Titel ein.';

  const servings = wholeNumber(draft.servings);
  if (!servings || servings > EDIT_LIMITS.servings) errors.servings = `Gib eine Zahl von 1 bis ${EDIT_LIMITS.servings} ein.`;

  const minutes = (field: 'prepTime' | 'cookTime' | 'totalTime'): number | null => {
    const value = wholeNumber(draft[field]);
    if (value === undefined || (value !== null && value > EDIT_LIMITS.minutes)) errors[field] = 'Gib ganze Minuten ein.';
    return value ?? null;
  };
  const prepTime = minutes('prepTime');
  const cookTime = minutes('cookTime');
  const totalTime = minutes('totalTime') ?? (prepTime !== null && cookTime !== null ? prepTime + cookTime : null);

  const ingredients = parseIngredients(draft.ingredients, errors);
  if (draft.ingredients.every(isEmptyIngredient)) errors.ingredients = 'Erfasse mindestens eine Zutat.';

  const tags = [...new Set(draft.tags.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
  if (tags.length > EDIT_LIMITS.tags || tags.some((tag) => tag.length > EDIT_LIMITS.tag)) {
    errors.tags = `Höchstens ${EDIT_LIMITS.tags} Tags mit je ${EDIT_LIMITS.tag} Zeichen.`;
  }

  if (Object.keys(errors).length > 0 || !servings) return { ok: false, errors };
  return {
    ok: true,
    recipe: {
      title,
      description: draft.description.trim() || null,
      servings,
      prep_time: prepTime,
      cook_time: cookTime,
      total_time: totalTime,
      difficulty: draft.difficulty || null,
      ingredients,
      instructions: draft.instructions
        .map((text) => text.trim())
        .filter(Boolean)
        .map((text, index) => ({ step: index + 1, text })),
      tags,
    },
  };
}

function parseIngredients(drafts: IngredientDraft[], errors: DraftErrors): Ingredient[] {
  return drafts.flatMap((draft, index) => {
    if (isEmptyIngredient(draft)) return [];
    const name = draft.name.trim();
    const amount = parseAmount(draft.amount);
    if (!name) errors[`ingredient-${index}-name`] = 'Gib einen Namen ein.';
    if (amount === undefined) errors[`ingredient-${index}-amount`] = 'Gib eine Zahl ein, zum Beispiel 1.5 oder 1/2.';
    return [{ name, amount: amount ?? null, unit: draft.unit.trim() || null, note: draft.note.trim() || null }];
  });
}

function isEmptyIngredient(draft: IngredientDraft): boolean {
  return Object.values(draft).every((value) => !value.trim());
}

function wholeNumber(input: string): number | null | undefined {
  const value = input.trim();
  if (!value) return null;
  return /^\d+$/.test(value) ? Number(value) : undefined;
}

function numberText(value: number | null): string {
  return value === null ? '' : String(value);
}
