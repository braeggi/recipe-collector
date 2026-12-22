import { useEffect, useRef, useState } from 'preact/hooks';
import { compressPhoto } from '@/lib/compress-photo';
import { extractErrorMessage, isExtractErrorCode } from '@/lib/extract/messages';
import { MAX_BOOK_TITLE_LENGTH, MAX_PHOTO_BYTES, MAX_PHOTOS } from '@/lib/extract/photo-limits';

type Props = { remaining: number };
type Photo = { blob: Blob; previewUrl: string };

const actionButton = 'inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-control px-6 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

export default function PhotoImportForm({ remaining }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const previewUrls = useRef<string[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [bookTitle, setBookTitle] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = busy || preparing;

  useEffect(() => () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  if (remaining <= 0) return null;

  async function addPhotos(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length === 0) return;
    setError(files.length > MAX_PHOTOS - photos.length ? `Du kannst höchstens ${MAX_PHOTOS} Fotos pro Rezept verwenden.` : null);
    setPreparing(true);
    const added: Photo[] = [];
    for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
      const blob = await compressPhoto(file, MAX_PHOTO_BYTES);
      if (!blob) {
        setError(extractErrorMessage('INVALID_PHOTO'));
        continue;
      }
      const previewUrl = URL.createObjectURL(blob);
      previewUrls.current.push(previewUrl);
      added.push({ blob, previewUrl });
    }
    setPhotos((current) => [...current, ...added]);
    setPreparing(false);
  }

  function removePhoto(photo: Photo) {
    URL.revokeObjectURL(photo.previewUrl);
    setPhotos((current) => current.filter((item) => item !== photo));
    setError(null);
  }

  async function submit(event: Event) {
    event.preventDefault();
    if (locked || photos.length === 0) return;
    setBusy(true);
    setError(null);

    const form = new FormData();
    photos.forEach(({ blob }, index) => form.append('photos', blob, `photo-${index + 1}.jpg`));
    form.set('bookTitle', bookTitle);

    const response = await fetch('/api/recipes/import-photos', { method: 'POST', body: form }).catch(() => null);
    const body: { id?: string; code?: string } = response ? await response.json().catch(() => ({})) : {};
    if (response?.ok && body.id) {
      window.location.assign(`/recipes/${body.id}/edit?notice=photo-imported`);
      return;
    }
    if (response?.status === 401) {
      window.location.assign('/login?redirect=/recipes/new');
      return;
    }
    const code = body.code ?? '';
    setError(code === 'NOT_A_RECIPE' ? 'Auf den Fotos wurde kein Rezept gefunden. Achte auf gutes Licht und scharfe Schrift.' : extractErrorMessage(isExtractErrorCode(code) ? code : 'UPLOAD_FAILED'));
    setBusy(false);
  }

  return (
    <form onSubmit={submit} aria-busy={locked} class="flex w-full flex-col gap-4 text-left">
      <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(event) => void addPhotos(event.currentTarget)} />

      {photos.length > 0 && (
        <ul class="grid grid-cols-4 gap-3" aria-label="Ausgewählte Fotos">
          {photos.map((photo, index) => (
            <li key={photo.previewUrl} class="relative">
              <img src={photo.previewUrl} alt={`Foto ${index + 1}`} class="aspect-[3/4] w-full rounded-control border border-border object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(photo)}
                disabled={locked}
                aria-label={`Foto ${index + 1} entfernen`}
                class="absolute -right-2 -top-2 flex size-11 items-center justify-center disabled:opacity-60"
              >
                <span class="flex size-7 items-center justify-center rounded-full border border-border-strong bg-surface-raised text-text">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {photos.length < MAX_PHOTOS && (
        <button type="button" onClick={() => fileInput.current?.click()} disabled={locked} class={`${actionButton} border border-border-strong bg-surface-raised text-text hover:bg-surface`}>
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" /><circle cx="12" cy="13" r="3" /></svg>
          {preparing ? 'Foto wird vorbereitet…' : photos.length === 0 ? 'Rezept fotografieren' : 'Weiteres Foto'}
        </button>
      )}

      {photos.length > 0 && (
        <>
          <div class="flex flex-col gap-1.5">
            <label for="book-title" class="font-medium">Buchtitel (optional)</label>
            <input
              id="book-title"
              type="text"
              autoComplete="off"
              maxLength={MAX_BOOK_TITLE_LENGTH}
              value={bookTitle}
              onInput={(event) => setBookTitle(event.currentTarget.value)}
              disabled={busy}
              class="min-h-12 w-full rounded-control border border-border-strong bg-surface-raised px-4 text-base text-text disabled:opacity-60"
            />
          </div>
          <button type="submit" disabled={locked} class={`${actionButton} bg-highlight text-highlight-contrast hover:bg-highlight-hover`}>
            {busy && <span class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
            {busy ? 'Rezept wird ausgelesen…' : 'Rezept auslesen'}
          </button>
        </>
      )}

      <p role="status" class="sr-only">{busy ? 'Rezept wird ausgelesen…' : ''}</p>
      {error && <p role="alert" class="rounded-control bg-danger-soft px-4 py-3 font-medium text-danger">{error}</p>}
      <p class="text-center text-sm text-text-muted">Bis zu {MAX_PHOTOS} Fotos, zum Beispiel aus einem Kochbuch. OpenAI liest sie aus, die App speichert sie nicht.</p>
    </form>
  );
}
