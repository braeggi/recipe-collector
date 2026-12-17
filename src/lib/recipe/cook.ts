export function clampCookStep(step: number, instructionCount: number): number {
  if (!Number.isInteger(step)) return 0;
  return Math.min(Math.max(step, 0), instructionCount);
}
