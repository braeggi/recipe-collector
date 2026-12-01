const amountFormat = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 2, useGrouping: false });

export function scaleAmount(amount: number | null, base: number, target: number): number | null {
  if (amount === null) return null;
  return (amount * target) / base;
}

export function formatAmount(value: number): string {
  return amountFormat.format(value);
}
