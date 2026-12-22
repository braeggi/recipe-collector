import { actions } from 'astro:actions';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { EDIT_LIMITS, parseRecipeDraft, toRecipeDraft, type DraftErrors, type IngredientDraft, type RecipeDraft } from '@/lib/recipe/edit';
import { difficultyLabels } from '@/lib/recipe/labels';
import type { Difficulty, ExtractedRecipe } from '@/lib/recipe/types';

type Props = { recipeId: string; recipe: ExtractedRecipe };

type TextFieldProps = {
  id: string;
  label: string;
  value: string;
  onValue: (value: string) => void;
  error?: string;
  hint?: string;
  inputMode?: 'text' | 'numeric' | 'decimal';
  maxLength?: number;
  required?: boolean;
  class?: string;
};

const EMPTY_INGREDIENT: IngredientDraft = { name: '', amount: '', unit: '', note: '' };
const TIME_FIELDS = [
  ['prepTime', 'Vorbereitung (Min.)'],
  ['cookTime', 'Kochen (Min.)'],
  ['totalTime', 'Gesamt (Min.)'],
] as const;

const controlClass = 'w-full scroll-mb-48 scroll-mt-12 rounded-control border border-border-strong bg-surface-raised px-3 text-base text-text aria-invalid:border-danger';
const secondaryButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-border bg-surface-raised px-4 py-2 font-semibold text-text transition-colors hover:bg-surface-muted';
const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-muted hover:text-text disabled:opacity-30';

const icons = {
  remove: ['M18 6 6 18', 'm6 6 12 12'],
  up: ['m18 15-6-6-6 6'],
  down: ['m6 9 6 6 6-6'],
  add: ['M5 12h14', 'M12 5v14'],
};

function fieldId(key: string): string {
  return `edit-${key}`;
}

function saveErrorMessage(code: string): string {
  if (code === 'UNAUTHORIZED') return 'Deine Anmeldung ist abgelaufen. Melde dich in einem neuen Tab an und speichere dann hier noch einmal.';
  if (code === 'NOT_FOUND') return 'Dieses Rezept gibt es nicht mehr.';
  if (code === 'BAD_REQUEST') return 'Einige Eingaben sind ungültig. Prüfe die Felder und speichere noch einmal.';
  return 'Das Rezept konnte nicht gespeichert werden. Versuche es noch einmal.';
}

function SmallIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {icons[name].map((path) => <path d={path} />)}
    </svg>
  );
}

function TextField({ id, label, value, onValue, error, hint, class: className = '', ...input }: TextFieldProps) {
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <div class={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label for={id} class="font-medium">{label}</label>
      <input
        {...input}
        id={id}
        type="text"
        autoComplete="off"
        value={value}
        onInput={(event) => onValue(event.currentTarget.value)}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        class={`${controlClass} min-h-12`}
      />
      {hint && <p id={`${id}-hint`} class="text-sm text-text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} class="text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}

function FormSection({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <fieldset class="flex min-w-0 flex-col gap-5 border-t border-border pt-6">
      <legend class="float-left w-full text-2xl font-extrabold">{title}</legend>
      {children}
    </fieldset>
  );
}

export default function EditRecipeForm({ recipeId, recipe }: Props) {
  const [draft, setDraft] = useState<RecipeDraft>(() => toRecipeDraft(recipe));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingFocus.current) return;
    document.getElementById(fieldId(pendingFocus.current))?.focus();
    pendingFocus.current = null;
  });

  useEffect(() => {
    if (!dirty) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [dirty]);

  const change = (changes: Partial<RecipeDraft>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setErrors({});
    setDirty(true);
  };

  const changeIngredient = (index: number, changes: Partial<IngredientDraft>) =>
    change({ ingredients: draft.ingredients.map((item, position) => (position === index ? { ...item, ...changes } : item)) });

  const addIngredient = () => {
    pendingFocus.current = `ingredient-${draft.ingredients.length}-amount`;
    change({ ingredients: [...draft.ingredients, EMPTY_INGREDIENT] });
  };

  const removeIngredient = (index: number) => {
    pendingFocus.current = 'add-ingredient';
    change({ ingredients: draft.ingredients.filter((_, position) => position !== index) });
  };

  const addStep = () => {
    pendingFocus.current = `step-${draft.instructions.length}`;
    change({ instructions: [...draft.instructions, ''] });
  };

  const removeStep = (index: number) => {
    pendingFocus.current = 'add-step';
    change({ instructions: draft.instructions.filter((_, position) => position !== index) });
  };

  const moveStep = (from: number, to: number) => {
    const instructions = [...draft.instructions];
    instructions.splice(to, 0, ...instructions.splice(from, 1));
    pendingFocus.current = `step-${to}`;
    change({ instructions });
  };

  async function save(event: Event) {
    event.preventDefault();
    if (saving) return;
    setSaveError(null);

    const result = parseRecipeDraft(draft);
    if (!result.ok) {
      pendingFocus.current = Object.keys(result.errors)[0] ?? null;
      setErrors(result.errors);
      return;
    }

    setSaving(true);
    const response = await actions.recipe.update({ id: recipeId, recipe: result.recipe }).catch(() => null);
    if (!response || response.error) {
      setSaveError(saveErrorMessage(response?.error?.code ?? ''));
      setSaving(false);
      return;
    }
    setDirty(false);
    requestAnimationFrame(() => window.location.assign(`/recipes/${recipeId}?notice=recipe-saved`));
  }

  return (
    <form onSubmit={save} noValidate aria-busy={saving} class="flex flex-col gap-10">
      <div class="flex flex-col gap-5">
        <TextField id={fieldId('title')} label="Titel" value={draft.title} onValue={(title) => change({ title })} error={errors.title} maxLength={EDIT_LIMITS.title} required />
        <div class="flex flex-col gap-1.5">
          <label for={fieldId('description')} class="font-medium">Beschreibung</label>
          <textarea
            id={fieldId('description')}
            rows={3}
            maxLength={EDIT_LIMITS.description}
            value={draft.description}
            onInput={(event) => change({ description: event.currentTarget.value })}
            class={`${controlClass} field-sizing-content min-h-24 py-3`}
          />
        </div>
        <div class="grid grid-cols-2 items-start gap-4">
          <TextField id={fieldId('servings')} label="Portionen" inputMode="numeric" value={draft.servings} onValue={(servings) => change({ servings })} error={errors.servings} required />
          <div class="flex min-w-0 flex-col gap-1.5">
            <label for={fieldId('difficulty')} class="font-medium">Schwierigkeit</label>
            <select
              id={fieldId('difficulty')}
              value={draft.difficulty}
              onChange={(event) => change({ difficulty: event.currentTarget.value as Difficulty | '' })}
              class={`${controlClass} min-h-12`}
            >
              <option value="">Keine Angabe</option>
              {Object.entries(difficultyLabels).map(([value, label]) => <option value={value}>{label}</option>)}
            </select>
          </div>
        </div>
        <div class="grid items-start gap-4 sm:grid-cols-3">
          {TIME_FIELDS.map(([field, label]) => (
            <TextField id={fieldId(field)} label={label} inputMode="numeric" value={draft[field]} onValue={(value) => change({ [field]: value })} error={errors[field]} />
          ))}
        </div>
        <TextField id={fieldId('tags')} label="Tags" hint="Trenne Tags mit einem Komma." value={draft.tags} onValue={(tags) => change({ tags })} error={errors.tags} />
      </div>

      <FormSection title="Zutaten">
        <ul class="flex flex-col gap-4">
          {draft.ingredients.map((ingredient, index) => {
            const key = `ingredient-${index}`;
            return (
              <li class="flex items-start gap-1 rounded-card bg-surface-muted p-4 pr-2">
                <div role="group" aria-label={`Zutat ${index + 1}`} class="grid min-w-0 flex-1 grid-cols-2 items-start gap-3 md:grid-cols-[6rem_6rem_1fr_1fr]">
                  <TextField id={fieldId(`${key}-amount`)} label="Menge" inputMode="text" value={ingredient.amount} onValue={(amount) => changeIngredient(index, { amount })} error={errors[`${key}-amount`]} />
                  <TextField id={fieldId(`${key}-unit`)} label="Einheit" maxLength={EDIT_LIMITS.unit} value={ingredient.unit} onValue={(unit) => changeIngredient(index, { unit })} />
                  <TextField id={fieldId(`${key}-name`)} label="Zutat" maxLength={EDIT_LIMITS.name} value={ingredient.name} onValue={(name) => changeIngredient(index, { name })} error={errors[`${key}-name`]} class="col-span-2 md:col-span-1" />
                  <TextField id={fieldId(`${key}-note`)} label="Notiz" maxLength={EDIT_LIMITS.note} value={ingredient.note} onValue={(note) => changeIngredient(index, { note })} class="col-span-2 md:col-span-1" />
                </div>
                <button type="button" onClick={() => removeIngredient(index)} aria-label={`Zutat ${index + 1} entfernen`} class={iconButton}><SmallIcon name="remove" /></button>
              </li>
            );
          })}
        </ul>
        {errors.ingredients && <p role="alert" class="font-medium text-danger">{errors.ingredients}</p>}
        <button id={fieldId('add-ingredient')} type="button" onClick={addIngredient} disabled={draft.ingredients.length >= EDIT_LIMITS.ingredients} class={`${secondaryButton} self-start`}>
          <SmallIcon name="add" />Zutat hinzufügen
        </button>
      </FormSection>

      <FormSection title="Zubereitung">
        <ol class="flex flex-col gap-4">
          {draft.instructions.map((text, index) => (
            <li class="flex flex-col gap-1.5">
              <div class="flex items-center">
                <label for={fieldId(`step-${index}`)} class="flex-1 font-medium">Schritt {index + 1}</label>
                <button type="button" onClick={() => moveStep(index, index - 1)} disabled={index === 0} aria-label={`Schritt ${index + 1} nach oben`} class={iconButton}><SmallIcon name="up" /></button>
                <button type="button" onClick={() => moveStep(index, index + 1)} disabled={index === draft.instructions.length - 1} aria-label={`Schritt ${index + 1} nach unten`} class={iconButton}><SmallIcon name="down" /></button>
                <button type="button" onClick={() => removeStep(index)} aria-label={`Schritt ${index + 1} entfernen`} class={iconButton}><SmallIcon name="remove" /></button>
              </div>
              <textarea
                id={fieldId(`step-${index}`)}
                rows={3}
                maxLength={EDIT_LIMITS.step}
                value={text}
                onInput={(event) => {
                  const value = event.currentTarget.value;
                  change({ instructions: draft.instructions.map((item, position) => (position === index ? value : item)) });
                }}
                class={`${controlClass} field-sizing-content min-h-24 py-3`}
              />
            </li>
          ))}
        </ol>
        <button id={fieldId('add-step')} type="button" onClick={addStep} disabled={draft.instructions.length >= EDIT_LIMITS.steps} class={`${secondaryButton} self-start`}>
          <SmallIcon name="add" />Schritt hinzufügen
        </button>
      </FormSection>

      <div class="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-3 rounded-card border border-border bg-surface-raised p-3 md:bottom-4">
        {saveError && <p role="alert" class="rounded-control bg-danger-soft px-4 py-3 font-medium text-danger">{saveError}</p>}
        <div class="flex gap-3">
          <button type="submit" disabled={saving} class="inline-flex min-h-12 flex-1 items-center justify-center rounded-control bg-accent px-4 font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:opacity-60">
            {saving ? 'Wird gespeichert…' : 'Speichern'}
          </button>
          <a href={`/recipes/${recipeId}`} class={`${secondaryButton} min-h-12`}>Abbrechen</a>
        </div>
      </div>
    </form>
  );
}
