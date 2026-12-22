import OpenAI from 'openai';
import { OPENAI_API_KEY, OPENAI_MODEL } from 'astro:env/server';
import type { SourceType } from '@/lib/recipe/types';
import { ExtractError } from './errors';

const SOURCE_CONTEXT: Record<SourceType, string> = {
  website: 'This content is from a website. Extract the complete recipe information.',
  youtube: `This content is from a YouTube video description.
- Extract ONLY the recipe information that is clearly present in the description
- DO NOT invent ingredients or steps that are not mentioned`,
  tiktok: `This content is from a TikTok video caption.
- Extract ONLY the recipe information that is clearly present in the caption
- DO NOT invent ingredients or steps that are not mentioned`,
  photo: `The images are photos of one recipe, for example cookbook pages or a handwritten card. They can be out of order.
- Extract ONLY what is legible in the photos
- DO NOT invent ingredients or steps
- If a quantity is illegible, set amount and unit to null
- If several recipes are visible, extract only the most prominent complete one`,
};

const RULES = `Rules:
- Write all text, including the title, in Swiss Standard German (Schweizer Hochdeutsch): translate English or other languages, always write "ss", never "ß"
- Use metric units (g, kg, ml, l, EL, TL, Prise, Stück, Bund, Dose)
- If the source gives no quantity, set amount and unit to null. Never estimate quantities.
- servings is the number of portions the whole recipe makes. If the source does not state it, estimate a realistic number for the dish (a cake or tray bake 8–12, a main dish 4). Use 1 only if the recipe is clearly for one person.
- Put preparation details (gehackt, gewürfelt) into note, otherwise null
- Number the steps sequentially starting from 1
- Estimate difficulty from the number and complexity of steps
- Add up to 5 short lowercase tags in German (vegetarisch, vegan, glutenfrei, schnell, dessert, …)
- Times in minutes; null if the source gives no time and you cannot derive it
- If the content contains no recipe, return an empty ingredients list`;

const nullable = (type: string) => ({ type: [type, 'null'] });

const RECIPE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'description', 'servings', 'prep_time', 'cook_time', 'total_time', 'difficulty', 'ingredients', 'instructions', 'tags'],
  properties: {
    title: { type: 'string' },
    description: { ...nullable('string'), description: 'Short description, 1–2 sentences' },
    servings: { type: 'number' },
    prep_time: nullable('number'),
    cook_time: nullable('number'),
    total_time: nullable('number'),
    difficulty: { type: ['string', 'null'], enum: ['easy', 'medium', 'hard', null] },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'amount', 'unit', 'note'],
        properties: { name: { type: 'string' }, amount: nullable('number'), unit: nullable('string'), note: nullable('string') },
      },
    },
    instructions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['step', 'text'],
        properties: { step: { type: 'number' }, text: { type: 'string' } },
      },
    },
    tags: { type: 'array', items: { type: 'string' } },
  },
} as const;

let client: OpenAI | null = null;

function openai(): OpenAI {
  client ??= new OpenAI({ apiKey: OPENAI_API_KEY, timeout: 60_000, maxRetries: 1 });
  return client;
}

function recipePrompt(sourceType: SourceType): string {
  return `Extract the recipe from the following content.\n\n${SOURCE_CONTEXT[sourceType]}\n\n${RULES}`;
}

export function extractRecipeWithAi(content: string, sourceType: SourceType): Promise<unknown> {
  return requestRecipe(`${recipePrompt(sourceType)}\n\nContent:\n${content}`);
}

export function extractRecipeFromPhotosWithAi(photos: string[]): Promise<unknown> {
  return requestRecipe([
    {
      role: 'user',
      content: [
        { type: 'input_text', text: recipePrompt('photo') },
        ...photos.map((photo) => ({ type: 'input_image' as const, image_url: photo, detail: 'high' as const })),
      ],
    },
  ]);
}

async function requestRecipe(input: string | OpenAI.Responses.ResponseInput): Promise<unknown> {
  try {
    const response = await openai().responses.create({
      model: OPENAI_MODEL ?? 'gpt-5.4-mini',
      instructions: 'You are a recipe extraction expert.',
      input,
      store: false,
      text: { format: { type: 'json_schema', name: 'recipe_extraction', strict: true, schema: RECIPE_SCHEMA } },
      max_output_tokens: 12_000,
    });
    return JSON.parse(response.output_text);
  } catch (error) {
    throw new ExtractError('AI_FAILED', error instanceof Error ? error.message : 'unknown');
  }
}
