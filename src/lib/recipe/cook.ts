export function clampStepIndex(index: unknown, stepCount: number): number {
  if (typeof index !== 'number' || !Number.isInteger(index)) return 0;
  return Math.min(Math.max(index, 0), Math.max(stepCount - 1, 0));
}
