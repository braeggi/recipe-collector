import * as cheerio from 'cheerio';
import { ExtractError } from './errors';
import { safeFetch } from './safe-fetch';
import { findJsonLdNode } from './json-ld';
import { parseNutrition } from './nutrition';
import type { Nutrition } from '@/lib/recipe/types';

type JsonObject = Record<string, unknown>;

const MAX_CONTENT_LENGTH = 15_000;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function findJsonLdRecipe(html: string): JsonObject | null {
  return findJsonLdNode(html, 'Recipe');
}

function imageCandidate(image: unknown): unknown {
  if (Array.isArray(image)) return imageCandidate(image.at(-1));
  if (isObject(image)) return image.url ?? image.contentUrl;
  return image;
}

export function resolveImageUrl(image: unknown, pageUrl: string): string | null {
  const candidate = imageCandidate(image);
  if (typeof candidate !== 'string' || candidate.trim() === '') return null;
  try {
    const url = new URL(candidate.trim(), pageUrl);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join('\n');
  if (isObject(value)) return textOf(value.text ?? value.itemListElement ?? value.name ?? '');
  return '';
}

function recipeToContent(recipe: JsonObject): string {
  const lines = [`Recipe: ${textOf(recipe.name)}`];
  if (recipe.description) lines.push(`Description: ${textOf(recipe.description)}`);
  if (recipe.recipeYield) lines.push(`Yield: ${textOf(recipe.recipeYield)}`);
  for (const key of ['prepTime', 'cookTime', 'totalTime'] as const) {
    if (recipe[key]) lines.push(`${key}: ${textOf(recipe[key])}`);
  }
  const ingredients = recipe.recipeIngredient;
  if (ingredients) {
    lines.push('Ingredients:', ...(Array.isArray(ingredients) ? ingredients : [ingredients]).map((item) => `- ${textOf(item)}`));
  }
  if (recipe.recipeInstructions) lines.push('Instructions:', textOf(recipe.recipeInstructions));
  return lines.join('\n');
}

export type WebsiteContent = { content: string; image: string | null; title: string; nutrition: Nutrition | null };

export async function readWebsite(url: string): Promise<WebsiteContent> {
  const { body, finalUrl } = await safeFetch(url);
  const recipe = findJsonLdRecipe(body);
  const $ = cheerio.load(body);

  if (recipe) {
    return {
      content: recipeToContent(recipe).slice(0, MAX_CONTENT_LENGTH),
      image: resolveImageUrl(recipe.image, finalUrl) ?? resolveImageUrl($('meta[property="og:image"]').attr('content'), finalUrl),
      title: textOf(recipe.name),
      nutrition: parseNutrition(recipe.nutrition),
    };
  }

  $('script, style, noscript, nav, header, footer, aside, form, iframe, svg').remove();
  const main = $('main, article, [itemtype*="Recipe"]').first();
  const content = (main.length ? main.text() : $('body').text()).replace(/\s+/g, ' ').trim();
  if (content.length < 50) throw new ExtractError('NOT_A_RECIPE', 'no content');

  return {
    content: content.slice(0, MAX_CONTENT_LENGTH),
    image: resolveImageUrl(
      $('meta[property="og:image"]').attr('content') ?? $('article img').first().attr('src'),
      finalUrl,
    ),
    title: $('meta[property="og:title"]').attr('content') ?? $('title').text().trim(),
    nutrition: null,
  };
}
