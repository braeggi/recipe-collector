import { BlockList, isIP } from 'node:net';
import { lookup as dnsLookup } from 'node:dns/promises';
import { ExtractError } from './errors';

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const blocked = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) {
  blocked.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32],
  ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const) {
  blocked.addSubnet(network, prefix, 'ipv6');
}

const MAPPED_IPV4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

export function isPublicAddress(ip: string): boolean {
  const mapped = MAPPED_IPV4.exec(ip);
  if (mapped) return isPublicAddress(mapped[1]);
  const family = isIP(ip);
  if (family === 4) return !blocked.check(ip, 'ipv4');
  if (family === 6) return !blocked.check(ip, 'ipv6');
  return false;
}

type SafeFetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  lookup?: (host: string) => Promise<string[]>;
  fetchImpl?: typeof fetch;
};

export type SafeFetchResult = { finalUrl: string; contentType: string; body: string };

async function resolveAll(host: string): Promise<string[]> {
  const records = await dnsLookup(host, { all: true, verbatim: true });
  return records.map((record) => record.address);
}

function parseHttpUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ExtractError('INVALID_URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new ExtractError('INVALID_URL');
  return url;
}

async function assertPublicHost(url: URL, lookup: (host: string) => Promise<string[]>): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [host] : await lookup(host).catch(() => {
    throw new ExtractError('FETCH_FAILED', 'dns');
  });
  if (addresses.length === 0 || !addresses.every(isPublicAddress)) throw new ExtractError('INVALID_URL');
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new ExtractError('FETCH_FAILED', 'too large');
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function safeFetch(value: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const {
    timeoutMs = 10_000,
    maxBytes = 3 * 1024 * 1024,
    maxRedirects = 3,
    lookup = resolveAll,
    fetchImpl = fetch,
  } = options;

  let url = parseHttpUrl(value);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    await assertPublicHost(url, lookup);
    for (let redirects = 0; ; redirects++) {
      const response = await fetchImpl(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || redirects >= maxRedirects) throw new ExtractError('FETCH_FAILED', 'redirect');
        url = parseHttpUrl(new URL(location, url).toString());
        await assertPublicHost(url, lookup).catch(() => {
          throw new ExtractError('FETCH_FAILED', 'redirect target');
        });
        continue;
      }

      if (!response.ok) throw new ExtractError('FETCH_FAILED', `status ${response.status}`);
      const body = await readLimited(response, maxBytes);
      return {
        finalUrl: url.toString(),
        contentType: response.headers.get('content-type')?.split(';')[0].trim() ?? '',
        body,
      };
    }
  } catch (error) {
    if (error instanceof ExtractError) throw error;
    throw new ExtractError('FETCH_FAILED', error instanceof Error ? error.name : 'unknown');
  } finally {
    clearTimeout(timer);
  }
}
