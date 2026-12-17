import type { Ingredient } from './types';

const amountFormat = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 2, useGrouping: false });

export function scaleAmount(amount: number | null, base: number, target: number): number | null {
  if (amount === null) return null;
  return (amount * target) / base;
}

export function formatAmount(value: number): string {
  return amountFormat.format(value);
}

export function scaledQuantity(ingredient: Ingredient, base: number, target: number): string {
  const amount = scaleAmount(ingredient.amount, base, target);
  return amount === null ? '' : [formatAmount(amount), ingredient.unit].filter(Boolean).join(' ');
}
