import { useEffect, useRef, useState } from 'preact/hooks';
import { extractErrorMessage, isExtractErrorCode } from '@/lib/extract/messages';

type Props = { initialUrl: string; remaining: number };

const PROGRESS_STEPS = ['Quelle wird geladen…', 'Rezept wird analysiert…'];

export default function ImportForm({ initialUrl, remaining }: Props) {
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const exhausted = remaining <= 0;

  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setStep(1), 3000);
    return () => clearTimeout(timer);
  }, [busy]);

  async function submit(event: Event) {
    event.preventDefault();
    if (running.current || exhausted) return;
    running.current = true;
    setBusy(true);
    setStep(0);
    setError(null);

    const response = await fetch('/api/recipes/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    }).catch(() => null);
    const body: { id?: string; code?: string } = response ? await response.json().catch(() => ({})) : {};
    if (response?.ok && body.id) {
      window.location.assign(`/recipes/${body.id}?notice=imported`);
      return;
    }
    if (response?.status === 401) {
      window.location.assign('/login?redirect=/recipes/new');
      return;
    }
    const code = body.code ?? '';
    setError(extractErrorMessage(isExtractErrorCode(code) ? code : 'FETCH_FAILED'));
    setBusy(false);
    running.current = false;
  }

  return (
    <form onSubmit={submit} aria-busy={busy} class="flex w-full flex-col items-center gap-4">
      <div class="flex w-full flex-col gap-2 sm:flex-row">
        <label for="import-url" class="sr-only">Link zum Rezept</label>
        <input
          id="import-url"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="off"
          required
          autoFocus
          placeholder="https://…"
          value={url}
          onInput={(event) => setUrl(event.currentTarget.value)}
          disabled={busy}
          class="min-h-13 w-full flex-1 rounded-control border border-border-strong bg-surface-raised px-5 text-base text-text placeholder:text-text-muted disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={busy || exhausted}
          class="inline-flex min-h-13 shrink-0 items-center justify-center gap-2 rounded-control bg-highlight px-6 font-semibold text-highlight-contrast transition-colors hover:bg-highlight-hover disabled:cursor-not-allowed disabled:opacity-60 sm:min-w-44"
        >
          {busy && <span class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
          {busy ? PROGRESS_STEPS[step] : 'Importieren'}
        </button>
      </div>

      <p role="status" class="sr-only">{busy ? PROGRESS_STEPS[step] : ''}</p>
      {error && <p role="alert" class="w-full rounded-control bg-danger-soft px-4 py-3 text-left font-medium text-danger">{error}</p>}
      {exhausted ? (
        <p role="alert" class="w-full rounded-control bg-info-soft px-4 py-3 text-left font-medium text-info">{extractErrorMessage('QUOTA_EXCEEDED')}</p>
      ) : (
        <p class="text-sm text-text-muted">Heute noch {remaining} von 10 Importen</p>
      )}
    </form>
  );
}
