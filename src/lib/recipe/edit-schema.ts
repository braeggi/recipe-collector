import { z } from 'astro/zod';
import { EDIT_LIMITS } from './edit';

const requiredText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().min(1).max(max).nullable();
const minutes = z.number().int().min(0).max(EDIT_LIMITS.minutes).nullable();

export const recipeEditSchema = z.object({
  title: requiredText(EDIT_LIMITS.title),
  description: optionalText(EDIT_LIMITS.description),
  servings: z.number().int().min(1).max(EDIT_LIMITS.servings),
  prep_time: minutes,
  cook_time: minutes,
  total_time: minutes,
  difficulty: z.enum(['easy', 'medium', 'hard']).nullable(),
  ingredients: z
    .array(
      z.object({
        name: requiredText(EDIT_LIMITS.name),
        amount: z.number().positive().nullable(),
        unit: optionalText(EDIT_LIMITS.unit),
        note: optionalText(EDIT_LIMITS.note),
      }),
    )
    .min(1)
    .max(EDIT_LIMITS.ingredients),
  instructions: z.array(z.object({ step: z.number().int().positive(), text: requiredText(EDIT_LIMITS.step) })).max(EDIT_LIMITS.steps),
  tags: z.array(requiredText(EDIT_LIMITS.tag)).max(EDIT_LIMITS.tags),
});
