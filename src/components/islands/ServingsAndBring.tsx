import { useState } from 'preact/hooks';
import type { Ingredient, Instruction } from '@/lib/recipe/types';
import CookMode from './CookMode';
import { scaledQuantity } from '@/lib/recipe/scaling';

type Props = {
  recipeId: string;
  title: string;
  baseServings: number;
  ingredients: Ingredient[];
  instructions: Instruction[];
  bringAction: string;
  withTabBar: boolean;
};

const MIN = 1;
const MAX = 99;

function StepButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled: boolean; children: preact.ComponentChildren }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      class="flex size-11 items-center justify-center rounded-control border border-border-strong bg-surface-raised text-lg text-text hover:bg-surface disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export default function ServingsAndBring({ recipeId, title, baseServings, ingredients, instructions, bringAction, withTabBar }: Props) {
  const [servings, setServings] = useState(baseServings);
  const change = (delta: number) => setServings((value) => Math.min(MAX, Math.max(MIN, value + delta)));

  return (
    <section aria-labelledby="ingredients-title" class="flex flex-col gap-5 rounded-card bg-surface-muted p-5 md:p-7">
      <h2 id="ingredients-title" class="text-3xl font-extrabold">Zutaten</h2>

      <div class="flex items-center gap-3">
        <span class="text-text-muted">Für</span>
        <StepButton label="Weniger Personen" onClick={() => change(-1)} disabled={servings <= MIN}>−</StepButton>
        <span class="min-w-6 text-center text-lg font-bold tabular-nums" aria-live="polite">{servings}</span>
        <StepButton label="Mehr Personen" onClick={() => change(1)} disabled={servings >= MAX}>+</StepButton>
        <span class="text-text-muted">{servings === 1 ? 'Person' : 'Personen'}</span>
      </div>

      <ul class="flex flex-col gap-3 border-t border-dashed border-border-strong pt-5">
        {ingredients.map((ingredient) => {
          const quantity = scaledQuantity(ingredient, baseServings, servings);
          return (
            <li class="grid grid-cols-[5.5rem_1fr] gap-x-4">
              <span class="text-right font-bold tabular-nums">{quantity}</span>
              <span>
                {ingredient.name}
                {ingredient.note && <span class="text-text-muted">, {ingredient.note}</span>}
              </span>
            </li>
          );
        })}
      </ul>

      {instructions.length > 0 && (
        <CookMode recipeId={recipeId} title={title} baseServings={baseServings} servings={servings} ingredients={ingredients} instructions={instructions} />
      )}

      <form
        method="post"
        action={bringAction}
        target="_blank"
        class={`sticky z-10 mt-1 md:static ${withTabBar ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'}`}
      >
        <input type="hidden" name="servings" value={servings} />
        <button
          type="submit"
          class="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-highlight px-4 font-semibold text-highlight-contrast shadow-[0_6px_20px_-8px_rgb(0_0_0/0.35)] transition-colors hover:bg-highlight-hover md:shadow-none"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg>
          Zu Bring! hinzufügen
        </button>
      </form>
    </section>
  );
}
