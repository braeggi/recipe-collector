import { useEffect, useRef, useState } from 'preact/hooks';
import type { Ingredient, Instruction } from '@/lib/recipe/types';
import { clampCookStep } from '@/lib/recipe/cook';
import { scaledQuantity } from '@/lib/recipe/scaling';

type Props = {
  recipeId: string;
  title: string;
  baseServings: number;
  servings: number;
  ingredients: Ingredient[];
  instructions: Instruction[];
};

type SavedProgress = { step: number; checked: number[] };

const SWIPE_DISTANCE = 60;

function progressKey(recipeId: string): string {
  return `cook:${recipeId}`;
}

function loadProgress(recipeId: string, instructionCount: number): SavedProgress {
  try {
    const saved = JSON.parse(sessionStorage.getItem(progressKey(recipeId)) ?? 'null') as SavedProgress | null;
    if (saved) return { step: clampCookStep(saved.step, instructionCount), checked: Array.isArray(saved.checked) ? saved.checked : [] };
  } catch {}
  return { step: 0, checked: [] };
}

function saveProgress(recipeId: string, progress: SavedProgress): void {
  try {
    sessionStorage.setItem(progressKey(recipeId), JSON.stringify(progress));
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

function IngredientChecklist({ ingredients, baseServings, servings, checked, onToggle }: {
  ingredients: Ingredient[];
  baseServings: number;
  servings: number;
  checked: number[];
  onToggle: (index: number) => void;
}) {
  return (
    <ul class="flex flex-col divide-y divide-border border-y border-border">
      {ingredients.map((ingredient, index) => {
        const done = checked.includes(index);
        return (
          <li>
            <label class="flex min-h-14 cursor-pointer items-center gap-4 py-3 text-lg">
              <input type="checkbox" checked={done} onChange={() => onToggle(index)} class="size-6 shrink-0 accent-accent" />
              <span class={done ? 'text-text-muted line-through' : ''}>
                <span class="font-bold tabular-nums">{scaledQuantity(ingredient, baseServings, servings)}</span> {ingredient.name}
                {ingredient.note && <span class="text-text-muted">, {ingredient.note}</span>}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

const footerButton = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-control px-4 text-lg font-semibold transition-colors disabled:opacity-40';

export default function CookMode({ recipeId, title, baseServings, servings, ingredients, instructions }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [checked, setChecked] = useState<number[]>([]);
  const [showIngredients, setShowIngredients] = useState(false);
  const screenStaysOn = useScreenWakeLock(open);
  const lastStep = instructions.length;
  const personLabel = servings === 1 ? 'Person' : 'Personen';

  useEffect(() => {
    if (open) saveProgress(recipeId, { step, checked });
  }, [open, recipeId, step, checked]);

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
    const progress = loadProgress(recipeId, lastStep);
    setStep(progress.step);
    setChecked(progress.checked);
    setShowIngredients(false);
    setOpen(true);
    dialog.current?.showModal();
  };

  const goTo = (target: number) => {
    setStep(clampCookStep(target, lastStep));
    setShowIngredients(false);
  };

  const finish = () => {
    setStep(0);
    setChecked([]);
    dialog.current?.close();
  };

  const advance = () => (step === lastStep ? finish() : goTo(step + 1));

  const toggleIngredient = (index: number) =>
    setChecked((current) => (current.includes(index) ? current.filter((item) => item !== index) : [...current, index]));

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') advance();
    if (event.key === 'ArrowLeft') goTo(step - 1);
  };

  const onTouchEnd = (event: TouchEvent) => {
    const origin = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!origin || !touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) advance();
    else goTo(step - 1);
  };

  const position = step === 0 ? 'Zutaten bereitlegen' : `Schritt ${step} von ${lastStep}`;
  const instruction = instructions[step - 1];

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
        onKeyDown={onKeyDown}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={onTouchEnd}
        class="m-0 h-dvh max-h-none w-full max-w-none bg-surface p-0 text-text backdrop:bg-surface"
      >
        <div class="flex h-full flex-col">
          <header class="border-b border-border px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            <div class="mx-auto flex max-w-2xl items-center gap-3 pb-3">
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
                <p class="text-sm text-text-muted">{position}{screenStaysOn && ' · Bildschirm bleibt an'}</p>
              </div>
              {step > 0 && (
                <button
                  type="button"
                  aria-pressed={showIngredients}
                  onClick={() => setShowIngredients((value) => !value)}
                  class="min-h-11 shrink-0 rounded-control border border-border-strong px-3 font-semibold hover:bg-surface-muted aria-pressed:bg-accent-soft aria-pressed:text-accent"
                >
                  Zutaten
                </button>
              )}
            </div>
            <div class="-mx-4 h-1 bg-surface-muted" aria-hidden="true">
              <div class="h-full bg-accent transition-[width]" style={{ width: `${(step / lastStep) * 100}%` }} />
            </div>
          </header>

          <div class="flex-1 overflow-y-auto px-4 py-8" aria-live="polite">
            <div class="mx-auto flex max-w-2xl flex-col gap-6">
              {step === 0 || showIngredients ? (
                <>
                  <h3 class="text-3xl font-extrabold">Zutaten für {servings} {personLabel}</h3>
                  {step === 0 && <p class="text-lg text-text-muted">Leg alles bereit und hake ab, was du hast.</p>}
                  <IngredientChecklist ingredients={ingredients} baseServings={baseServings} servings={servings} checked={checked} onToggle={toggleIngredient} />
                </>
              ) : (
                <>
                  <span class="flex size-12 items-center justify-center rounded-full bg-accent-soft text-xl font-bold text-accent" aria-hidden="true">{step}</span>
                  <p class="text-2xl leading-relaxed md:text-3xl md:leading-relaxed">{instruction?.text}</p>
                </>
              )}
            </div>
          </div>

          <footer class="border-t border-border px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
            <div class="mx-auto grid max-w-2xl grid-cols-2 gap-3">
              <button type="button" onClick={() => goTo(step - 1)} disabled={step === 0} class={`${footerButton} border border-border-strong bg-surface-raised text-text hover:bg-surface-muted`}>
                Zurück
              </button>
              <button type="button" onClick={advance} class={`${footerButton} bg-accent text-accent-contrast hover:bg-accent-hover`}>
                {step === lastStep ? 'Fertig' : 'Weiter'}
              </button>
            </div>
          </footer>
        </div>
      </dialog>
    </>
  );
}
