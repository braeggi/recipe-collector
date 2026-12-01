import type { Ingredient, Nutrition } from './types';
import { formatAmount } from './scaling';

export function formatIngredient(ingredient: Ingredient, amount: number | null = ingredient.amount): string {
  const parts = [amount === null ? null : formatAmount(amount), amount === null ? null : ingredient.unit, ingredient.name];
  const text = parts.filter(Boolean).join(' ');
  return ingredient.note ? `${text} (${ingredient.note})` : text;
}

export function formatMinutes(minutes: number | null): string | null {
  if (minutes === null) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function isoDuration(minutes: number | null): string | undefined {
  return minutes === null ? undefined : `PT${minutes}M`;
}

export function formatNutrition(nutrition: Nutrition | null): string[] {
  if (!nutrition) return [];
  const entries: [string, number | null, string][] = [
    ['Energie', nutrition.calories, 'kcal'],
    ['Eiweiss', nutrition.protein, 'g'],
    ['Fett', nutrition.fat, 'g'],
    ['Kohlenhydrate', nutrition.carbohydrates, 'g'],
  ];
  return entries.filter(([, value]) => value !== null).map(([label, value, unit]) => `${label} ${formatAmount(value as number)} ${unit}`);
}
