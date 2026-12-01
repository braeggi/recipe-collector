import { safeFetch } from './safe-fetch';
import { findJsonLdNode } from './json-ld';
import { assertVideoHasRecipe } from './video';
import type { VideoInfo } from './youtube';

function metaContent(html: string, attribute: 'property' | 'name', key: string): string {
  const match = new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"`).exec(html);
  return match ? match[1] : '';
}

function fromRehydrationData(html: string): VideoInfo | null {
  const match = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!match) return null;
  try {
    const item = JSON.parse(match[1])?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
    if (!item?.desc) return null;
    return { title: item.desc, description: item.desc, thumbnail: item.video?.cover ?? item.video?.dynamicCover ?? null };
  } catch {
    return null;
  }
}

function fromVideoObject(html: string): VideoInfo | null {
  const video = findJsonLdNode(html, 'VideoObject');
  if (!video || typeof video.description !== 'string') return null;
  const thumbnail = Array.isArray(video.thumbnailUrl) ? video.thumbnailUrl[0] : video.thumbnailUrl;
  return {
    title: String(video.name ?? video.description),
    description: video.description,
    thumbnail: typeof thumbnail === 'string' ? thumbnail : null,
  };
}

function fromMetaTags(html: string): VideoInfo {
  return {
    title: metaContent(html, 'property', 'og:title'),
    description:
      metaContent(html, 'property', 'og:description') ||
      metaContent(html, 'name', 'twitter:description') ||
      metaContent(html, 'name', 'description'),
    thumbnail: metaContent(html, 'property', 'og:image') || null,
  };
}

export async function readTikTok(url: string): Promise<VideoInfo> {
  const { body } = await safeFetch(url);
  const info = fromRehydrationData(body) ?? fromVideoObject(body) ?? fromMetaTags(body);
  assertVideoHasRecipe(info.description, 'tiktok');
  return info;
}
