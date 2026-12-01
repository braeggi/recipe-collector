import * as cheerio from 'cheerio';

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasType(node: JsonObject, type: string): boolean {
  const value = node['@type'];
  return value === type || (Array.isArray(value) && value.includes(type));
}

function findNode(value: unknown, type: string): JsonObject | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findNode(item, type);
      if (found) return found;
    }
    return null;
  }
  if (!isObject(value)) return null;
  if (hasType(value, type)) return value;
  return findNode(value['@graph'], type);
}

export function findJsonLdNode(html: string, type: string): JsonObject | null {
  const $ = cheerio.load(html);
  for (const element of $('script[type="application/ld+json"]').toArray()) {
    try {
      const found = findNode(JSON.parse($(element).text()), type);
      if (found) return found;
    } catch {
      continue;
    }
  }
  return null;
}
