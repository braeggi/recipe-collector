import type { Nutrition } from '@/lib/recipe/types';

const KJ_PER_KCAL = 4.184;

function numberIn(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value !== 'string') return null;
  const match = /(\d+(?:[.,]\d+)?)/.exec(value);
  return match ? Number.parseFloat(match[1].replace(',', '.')) : null;
}

function grams(value: unknown): number | null {
  const amount = numberIn(value);
  return amount === null ? null : Math.round(amount * 10) / 10;
}

function kilocalories(value: unknown): number | null {
  const amount = numberIn(value);
  if (amount === null) return null;
  const isKilojoule = typeof value === 'string' && /kj/i.test(value) && !/kcal|cal/i.test(value);
  return Math.round(isKilojoule ? amount / KJ_PER_KCAL : amount);
}

export function parseNutrition(value: unknown): Nutrition | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const nutrition: Nutrition = {
    calories: kilocalories(source.calories),
    protein: grams(source.proteinContent),
    fat: grams(source.fatContent),
    carbohydrates: grams(source.carbohydrateContent),
  };
  return Object.values(nutrition).some((entry) => entry !== null) ? nutrition : null;
}
