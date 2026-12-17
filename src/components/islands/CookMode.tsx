import { useEffect, useRef, useState } from 'preact/hooks';
import type { Ingredient, Instruction } from '@/lib/recipe/types';
import { clampStepIndex } from '@/lib/recipe/cook';
import { scaledQuantity } from '@/lib/recipe/scaling';

type Props = {
  recipeId: string;
  title: string;
  baseServings: number;
  servings: number;
  ingredients: Ingredient[];
  instructions: Instruction[];
};

function progressKey(recipeId: string): string {
  return `cook:${recipeId}`;
}

function loadCurrentStep(recipeId: string, stepCount: number): number {
  try {
    const saved = JSON.parse(sessionStorage.getItem(progressKey(recipeId)) ?? 'null') as { current?: unknown } | null;
    return clampStepIndex(saved?.current, stepCount);
  } catch {
    return 0;
  }
}

function saveCurrentStep(recipeId: string, current: number): void {
  try {
    sessionStorage.setItem(progressKey(recipeId), JSON.stringify({ current }));
  } catch {}
}

function clearProgress(recipeId: string): void {
  try {
    sessionStorage.removeItem(progressKey(recipeId));
  } catch {}
}

function useScreenWakeLock(active: boolean): boolean {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let stopped = false;

    const request = async () => {
      if (sentinel && !sentinel.released) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
        if (stopped) return void sentinel.release();
        setLocked(true);
        sentinel.addEventListener('release', () => setLocked(false));
      } catch {
        setLocked(false);
      }
    };
    const requestWhenVisible = () => {
      if (document.visibilityState === 'visible') void request();
    };

    void request();
    document.addEventListener('visibilitychange', requestWhenVisible);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', requestWhenVisible);
      void sentinel?.release();
      setLocked(false);
    };
  }, [active]);

  return locked;
}

function stepClass(index: number, current: number): string {
  const base = 'flex w-full gap-4 rounded-card px-2 py-4 text-left text-xl leading-relaxed transition-colors md:text-2xl md:leading-relaxed';
  if (index === current) return `${base} bg-accent-soft text-text`;
  if (index < current) return `${base} text-text-muted hover:bg-surface-muted`;
  return `${base} text-text hover:bg-surface-muted`;
}

export default function CookMode({ recipeId, title, baseServings, servings, ingredients, instructions }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stepList = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);
  const screenStaysOn = useScreenWakeLock(open);
  const personLabel = servings === 1 ? 'Person' : 'Personen';

  useEffect(() => {
    if (open) saveCurrentStep(recipeId, current);
  }, [open, recipeId, current]);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previousOverflow;
    };
  }, [open]);

  const start = () => {
    const resumeAt = loadCurrentStep(recipeId, instructions.length);
    setCurrent(resumeAt);
    setOpen(true);
    dialog.current?.showModal();
    if (resumeAt > 0) requestAnimationFrame(() => stepList.current?.children[resumeAt]?.scrollIntoView({ block: 'center' }));
  };

  const finish = () => {
    clearProgress(recipeId);
    setCurrent(0);
    dialog.current?.close();
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        class="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border border-border-strong bg-surface-raised px-4 font-semibold text-text transition-colors hover:bg-surface"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z" /><path d="M6 17h12" /></svg>
        Kochmodus starten
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="cook-mode-title"
        onClose={() => setOpen(false)}
        class="m-0 h-dvh max-h-none w-full max-w-none bg-surface p-0 text-text backdrop:bg-surface"
      >
        <div class="flex h-full flex-col">
          <header class="border-b border-border px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            <div class="mx-auto flex max-w-3xl items-center gap-3 pb-3">
              <button
                type="button"
                aria-label="Kochmodus beenden"
                onClick={() => dialog.current?.close()}
                class="flex size-11 shrink-0 items-center justify-center rounded-control hover:bg-surface-muted"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
              </button>
              <div class="min-w-0 flex-1">
                <h2 id="cook-mode-title" class="truncate font-bold">{title}</h2>
                <p class="text-sm text-text-muted">
                  Für {servings} {personLabel}{screenStaysOn && ' · Bildschirm bleibt an'}
                </p>
              </div>
            </div>
          </header>

          <div class="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-6">
            <div class="mx-auto flex max-w-3xl flex-col gap-8">
              <section aria-labelledby="cook-ingredients-title" class="flex flex-col gap-4">
                <h3 id="cook-ingredients-title" class="text-2xl font-extrabold">Zutaten</h3>
                <ul class="gap-x-8 text-lg md:columns-2">
                  {ingredients.map((ingredient) => (
                    <li class="break-inside-avoid py-1">
                      <span class="font-bold tabular-nums">{scaledQuantity(ingredient, baseServings, servings)}</span> {ingredient.name}
                      {ingredient.note && <span class="text-text-muted">, {ingredient.note}</span>}
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="cook-steps-title" class="flex flex-col gap-2 border-t border-dashed border-border-strong pt-6">
                <h3 id="cook-steps-title" class="text-2xl font-extrabold">Zubereitung</h3>
                <p class="text-text-muted">Tippe auf den Schritt, bei dem du gerade bist.</p>
                <ol ref={stepList} class="-mx-2 mt-2 flex flex-col gap-1">
                  {instructions.map((instruction, index) => (
                    <li>
                      <button
                        type="button"
                        aria-current={index === current ? 'step' : undefined}
                        onClick={() => setCurrent(index)}
                        class={stepClass(index, current)}
                      >
                        <span
                          class={`flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-bold ${index === current ? 'bg-accent text-accent-contrast' : 'bg-surface-muted'}`}
                          aria-hidden="true"
                        >
                          {index + 1}
                        </span>
                        <span class="pt-0.5">{instruction.text}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>

              <button
                type="button"
                onClick={finish}
                class="inline-flex min-h-14 items-center justify-center rounded-control bg-accent px-4 text-lg font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
              >
                Fertig gekocht
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
