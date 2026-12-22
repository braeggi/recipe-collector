const PREFETCH_MAX_AGE_SECONDS = 10;

function isPrefetch(request: Request): boolean {
  if (request.method !== 'GET') return false;
  const { headers } = request;
  return headers.get('sec-purpose')?.includes('prefetch') === true || headers.get('sec-fetch-dest') === 'empty';
}

export function keepPrefetchedPage(request: Request, response: Response): Response {
  const isPage = response.status === 200 && response.headers.get('content-type')?.startsWith('text/html');
  if (isPage && isPrefetch(request)) response.headers.set('cache-control', `private, max-age=${PREFETCH_MAX_AGE_SECONDS}`);
  return response;
}
