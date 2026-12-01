import { YOUTUBE_API_KEY } from 'astro:env/server';
import { ExtractError } from './errors';
import { assertVideoHasRecipe } from './video';

export type VideoInfo = { title: string; description: string; thumbnail: string | null };

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export function youTubeVideoId(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.hostname.endsWith('youtu.be')) return url.pathname.slice(1).split('/')[0] || null;
  const fromQuery = url.searchParams.get('v');
  if (fromQuery) return fromQuery;
  const match = /^\/(?:shorts|embed|live)\/([^/?#]+)/.exec(url.pathname);
  return match ? match[1] : null;
}

async function fromDataApi(videoId: string, apiKey: string): Promise<VideoInfo | null> {
  const endpoint = new URL('https://www.googleapis.com/youtube/v3/videos');
  endpoint.search = new URLSearchParams({ part: 'snippet', id: videoId, key: apiKey }).toString();
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) return null;
  const data = (await response.json()) as { items?: { snippet: { title: string; description: string; thumbnails: Record<string, { url: string }> } }[] };
  const snippet = data.items?.[0]?.snippet;
  if (!snippet) return null;
  const thumbnails = snippet.thumbnails;
  return {
    title: snippet.title,
    description: snippet.description,
    thumbnail: thumbnails.maxres?.url ?? thumbnails.high?.url ?? thumbnails.default?.url ?? null,
  };
}

function runsText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map((run: { text?: string }) => run.text ?? '').join('');
  return '';
}

function metaContent(html: string, property: string): string {
  const match = new RegExp(`<meta property="${property}" content="([^"]*)"`).exec(html);
  return match ? match[1] : '';
}

function parseInitialData(html: string, thumbnail: string): VideoInfo | null {
  const initialData = /var ytInitialData = (\{[\s\S]+?\});/.exec(html);
  if (!initialData) return null;
  try {
    const contents = JSON.parse(initialData[1])?.contents?.twoColumnWatchNextResults?.results?.results?.contents ?? [];
    const primary = contents.find((item: Record<string, unknown>) => item.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
    const secondary = contents.find((item: Record<string, unknown>) => item.videoSecondaryInfoRenderer)?.videoSecondaryInfoRenderer;
    const description = runsText(secondary?.attributedDescription?.content ?? secondary?.description?.runs);
    if (description.length <= 50) return null;
    return { title: runsText(primary?.title?.runs) || metaContent(html, 'og:title'), description, thumbnail };
  } catch {
    return null;
  }
}

async function fromWatchPage(videoId: string): Promise<VideoInfo> {
  const response = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
    headers: { 'user-agent': BROWSER_UA, 'accept-language': 'de-CH,de;q=0.9,en;q=0.8' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new ExtractError('FETCH_FAILED', `youtube ${response.status}`);
  const html = await response.text();
  const thumbnail = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;

  const fromInitialData = parseInitialData(html, thumbnail);
  if (fromInitialData) return fromInitialData;

  return { title: metaContent(html, 'og:title'), description: metaContent(html, 'og:description'), thumbnail };
}

export async function readYouTube(url: string): Promise<VideoInfo> {
  const videoId = youTubeVideoId(url);
  if (!videoId) throw new ExtractError('INVALID_URL', 'no video id');
  const info = (YOUTUBE_API_KEY ? await fromDataApi(videoId, YOUTUBE_API_KEY).catch(() => null) : null) ?? (await fromWatchPage(videoId));
  assertVideoHasRecipe(info.description, 'youtube');
  return info;
}
