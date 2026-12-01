const BRING_DEEPLINK = 'https://api.getbring.com/rest/bringrecipes/deeplink';

export function parseServings(value: unknown, fallback: number): number {
  const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(99, Math.max(1, parsed));
}

export function bringDeeplink(recipeUrl: string, base: number, requested: number): string {
  const url = new URL(BRING_DEEPLINK);
  url.search = new URLSearchParams({
    url: recipeUrl,
    source: 'web',
    baseQuantity: String(base),
    requestedQuantity: String(requested),
  }).toString();
  return url.toString();
}

export async function servingsFromRequest(request: Request, fallback: number): Promise<number> {
  try {
    return parseServings((await request.formData()).get('servings')?.toString(), fallback);
  } catch {
    return fallback;
  }
}
