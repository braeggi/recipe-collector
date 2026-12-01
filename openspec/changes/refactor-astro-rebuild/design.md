# Design: Astro rebuild of RecipeToBring

Status: draft, 2026-11-27

## Intent

RecipeToBring turns a recipe URL (website, YouTube, TikTok) into a structured recipe and sends its ingredients to the Bring! shopping list. The first version was built on assumptions. The owner wants an expert rebuild that is lean, fast and maintainable. The owner handed all technical decisions to the builder of this design; decisions marked *(builder call)* were made without the owner and may be challenged during review.

## Goals
- Pages render as HTML on the server. JavaScript ships only for real interaction.
- Fast first load on a phone over a mobile network.
- A schema that lives in the repository and can be recreated with one command.
- Access control enforced by Postgres RLS, not by application code.
- Bring! import works for public, friends-only and private recipes.
- Clear empty, loading and error states on every screen.

## Non-goals
- Data or user migration from the old Supabase project (owner decision: fresh start).
- Offline usage. The app is installable, but needs a network.
- Editing recipe content after import (title, ingredients, steps).
- Favorites, comments, ratings, view counts.
- Account deletion and profile editing beyond what OAuth provides.
- Storing recipe images in Supabase Storage.

## Anti-goals (failure even if it works)
- A private recipe is readable by anybody without its share link.
- The service-role key is needed at runtime.
- The bundle grows back to a framework-heavy SPA (React runtime, animation libraries).
- The server fetches internal network addresses on user input (SSRF).

## Constraints
- Hosting: Vercel (as today).
- Node: Astro 7 requires Node ≥ 22.23.4. The local machine runs 22.15.1 and must be updated; pin the version in `.nvmrc` and `package.json#engines`, and select the same major on Vercel.
- Auth providers: Google OAuth and email magic link (as today).
- UI language: Standard German with Swiss spelling (ss, no ß). Extracted recipe content: Swiss Standard German, "ss" instead of "ß".
- Bring! fetches the recipe page from its own servers and reads schema.org `Recipe` JSON-LD. The page must be server-rendered and publicly reachable over HTTPS. Bring! does not work against `localhost`.
- Owner rule: no permanent `*.spec.ts` files. Temporary tests for verification are allowed and removed again.
- Owner rule: no code comments unless strictly necessary.
- Code, identifiers and commit messages in English.

## Approaches considered

| | Approach | Trade-off | Result |
|---|---|---|---|
| A | Astro SSR + Preact islands + Astro Actions | ~4 KB runtime only on interactive pages; JSX lets the builder port existing logic; no ShadCN/Radix, so dialogs use native `<dialog>` | **Chosen by owner** |
| B | Astro SSR + vanilla JS / Web Components | Smallest bundle; stateful UI (import progress, servings + Bring!) becomes hand-written DOM code; saves only ~4 KB vs A | Rejected |
| C | Astro SSR + React islands, keep ShadCN | Fastest port; ships React (~45 KB) on every interactive page, against the lean goal | Rejected |

## Architecture

```
Browser ──► Vercel (Astro SSR, @astrojs/vercel)
              │
              ├─ middleware.ts ── createServerClient (cookies getAll/setAll)
              │                   locals.supabase, locals.user (auth.getUser)
              │                   redirect to /login?redirect=… on protected routes
              │
              ├─ pages/*.astro ── read via locals.supabase  ──► Supabase (RLS)
              ├─ actions/*     ── mutations, Zod input      ──► Supabase (RLS / RPC)
              │                   POST /api/recipes/import ──► lib/extract ──► fetch URL / YouTube / TikTok
              │                                                └─► OpenAI (structured output)
              ├─ POST /recipes/[id]/bring ── public? use /recipes/<id>
              │                              else rpc create_bring_link ──► 303 to Bring! deeplink
              └─ pages/r/[token].astro ── rpc get_recipe_by_bring_token ──► JSON-LD for Bring!

Bring! servers ──GET /r/<token> or /recipes/<id>──► HTML + JSON-LD (no cookies)
```

### Stack
- `astro@7`, `output: 'server'`, `@astrojs/vercel`.
- `@astrojs/preact` for islands.
- `tailwindcss@4` via the Vite plugin; design tokens in `@theme`.
- `@supabase/ssr` and `@supabase/supabase-js`.
- `openai`, `cheerio`, `zod` (Astro bundles Zod for Actions).
- Supabase CLI for migrations and type generation (`supabase gen types typescript`).

### Environment variables
| Name | Scope | Purpose |
|---|---|---|
| `PUBLIC_SUPABASE_URL` | client + server | Project URL |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | client + server | Publishable (anon) key |
| `OPENAI_API_KEY` | server | Extraction |
| `OPENAI_MODEL` | server | Model id, default set by builder to a current low-cost model with structured output |
| `YOUTUBE_API_KEY` | server, optional | Video metadata |

Use `astro:env` with a schema so a missing variable fails at startup. No placeholder fallbacks.

*(builder call)* There is no `SITE_URL`. Absolute URLs (Bring! links, OAuth `redirectTo`, magic link `emailRedirectTo`) come from the request origin (`Astro.url.origin`). Preview and production deployments therefore work without extra configuration.

### Environments *(builder call)*
- One new Supabase project serves local development, Vercel previews and production. Local development may also use the local stack (`supabase start`).
- Supabase redirect allowlist: production domain, `http://localhost:4321/**` and a wildcard for Vercel previews (`https://*-<vercel-team>.vercel.app/**`).
- Vercel previews keep Deployment Protection. Bring! cannot reach a protected preview, so the Bring! end-to-end test runs on production.
- The production domain is set by the owner; the README uses a placeholder.

## Routes

| Route | Access | Content | Islands |
|---|---|---|---|
| `/` | public | Logged out: short landing (what it does, login). Logged in: redirect to `/recipes` | none |
| `/login` | public | Google button, email field for magic link, success and error states | none (HTML forms) |
| `/auth/callback` | public | OAuth PKCE code exchange, then redirect | – |
| `/auth/confirm` | public | Magic link `token_hash` verification (`verifyOtp`), then redirect | – |
| `/auth/logout` | POST | Sign out, redirect to `/` | – |
| `/recipes` | auth | Library with search and filters (GET form) | none |
| `/recipes/new` | auth | URL field, import progress, errors, remaining quota | `ImportForm` |
| `/recipes/[id]` | RLS | Detail: image, meta, ingredients, steps, servings, Bring!, owner actions | `ServingsAndBring` |
| `/api/recipes/import` | POST, auth | JSON `{ url }` → `201 { id }` or `422 { code }`; used by `ImportForm` | – |
| `/recipes/[id]/bring` | POST, RLS | Creates a Bring! link if needed, responds `303` to the Bring! deeplink | – |
| `/r/[token]` | public via token, 24 h | Read-only recipe view + JSON-LD; `noindex` | none |
| `/friends` | auth | Add by email, incoming/outgoing requests, friend list | none (HTML forms) |
| `404` | public | Not found | none |

### Library (`/recipes`)
- Scope chips: `Alle` (default) · `Meine` · `Von Freunden` · `Öffentlich`.
- Search field over title, tags and ingredient names.
- Time filter chips: `≤ 15 min` · `≤ 30 min` · `≤ 60 min` (on `total_time`).
- Tag chips from the tags of visible recipes.
- All filters are query parameters (`?scope=mine&q=pasta&time=30&tag=vegi`), so state survives reload and sharing. Submitting the form reloads the page; chips are links.
- Sorting: newest first. Pagination: "Mehr laden" link with `?page=n`, 24 per page.
- Empty states: no recipes at all → call to action "Erstes Rezept importierenn"; no results for filter → "Nichts gefunden" with a reset link.

### Recipe detail (`/recipes/[id]`)
- Hero image with fixed aspect ratio (no layout shift), fallback to `public/placeholder-recipe.svg`.
- Meta row: total time, servings, difficulty, source link (opens original).
- Ingredients scale with the servings control.
- Bring! button is sticky at the bottom on mobile.
- The Bring! button is a form (`method="post"`, `action="/recipes/<id>/bring"`, `target="_blank"`) with a hidden `servings` field. The island only keeps that field in sync with the servings control. This avoids popup blockers after an `await` and works without JavaScript (base servings).
- Owner only: visibility select (`Privat` · `Freunde` · `Öffentlich`) as a form, delete with a native `<dialog>` confirmation.
- *(builder call)* No long-lived share link. To share a recipe with others, the owner sets it to `Freunde` or `Öffentlich`.
- JSON-LD in the page for SEO when the recipe is public.

### Import (`/recipes/new`)
- One URL field (`type="url"`, `inputmode="url"`, autofocus) and a submit button.
- On submit the island calls `POST /api/recipes/import` (plain JSON, keeps the island small) and shows progress text: "Quelle wird geladen…" → "Rezept wird analysiert…". Extraction takes 5–20 seconds; the button stays disabled and the form is `aria-busy`.
- Success: redirect to `/recipes/[id]` with a one-time notice "Als privat gespeichert".
- Errors map to friendly messages (see `recipe-import` spec). The URL stays in the field.
- The page shows the remaining daily quota ("Heute noch 7 von 10 Importen").
- *(builder call)* The quota counts every import that reaches the AI call, successful or not. Checks that run before the AI call (invalid URL, fetch failure, video without recipe text) do not count. Reason: magic link allows anyone to register, so unlimited failed AI calls would leave costs open.
- *(builder call)* The previous preview step is removed. The recipe is saved directly as private; visibility and delete are on the detail page. Reason: one step less on a phone, and a preview without edit functions only asks "save or not".
- *(builder call)* Share target: the manifest declares `share_target` with GET to `/recipes/new?url=…`, so on Android the app appears in the share sheet. The page prefills the field from `?url=` and from `?text=` when it contains a URL.

### Friends (`/friends`)
- Form: email address with the button "Einladen" → sends a request. The response does not reveal whether an email is registered beyond "Anfrage gesendet" vs. "Kein Konto mit dieser E-Mail-Adresse gefunden" (same as today).
- Lists: incoming requests (accept/decline), outgoing requests (withdraw), friends (remove with confirmation).
- Every action is a plain form posting to an Astro Action; works without JavaScript.

## Data model (`supabase/migrations/0001_init.sql`)

```
auth.users ─1:1─ profiles(id, display_name, avatar_url)
     │
     ├─1:n─ recipes(id, owner_id, title, description, image_url, source_url, source_type,
     │              servings, prep_time, cook_time, total_time, difficulty,
     │              ingredients jsonb, instructions jsonb, tags text[],
     │              visibility, search tsvector*, created_at, updated_at)
     │        └─1:n─ bring_links(token, recipe_id, created_by, expires_at)
     ├─1:n─ recipe_imports(id, user_id, created_at)
     └─n:m─ friendships(id, requester_id, addressee_id, status, created_at)

recipes.owner_id references profiles(id), so PostgREST can embed the owner name.
* search: search_text column, maintained by trigger (lower-case title + tags + ingredient names), pg_trgm GIN index, queried with ilike
```

- Enums: `source_type` (`website`, `youtube`, `tiktok`), `difficulty` (`easy`, `medium`, `hard`), `visibility` (`private`, `friends`, `public`), `friendship_status` (`pending`, `accepted`).
- `recipes.visibility` default `private`.
- `bring_links`: `token uuid primary key default gen_random_uuid()`, `recipe_id` (cascade delete), `created_by`, `expires_at default now() + interval '24 hours'`. Expired rows are deleted when a new link is created (no cron needed).
- `ingredients`: `[{ name, amount: number|null, unit: string|null, note: string|null }]`. *(builder call)* `amount` is `null` when the source names no amount ("Salz", "etwas Pfeffer"). The AI does not estimate amounts any more, so the shopping list contains no invented quantities.
- `instructions`: `[{ step: number, text: string }]`.
- `nutrition` (jsonb, nullable): `{ calories, protein, fat, carbohydrates }` per serving, taken only from schema.org `NutritionInformation` of the source; never estimated.
- `friendships`: unique on `(least(requester_id, addressee_id), greatest(…))`; check `requester_id <> addressee_id`. Declining or withdrawing deletes the row (no `rejected` state).
- Trigger `on_auth_user_created` inserts the profile (display name and avatar from OAuth metadata, else the email local part).
- Trigger keeps `updated_at` current.

### Functions (all `security definer`, `set search_path = ''`, `stable` where read-only)
| Function | Purpose |
|---|---|
| `are_friends(a uuid, b uuid) → bool` | Used in RLS |
| `find_user_by_email(email text) → uuid` | Friend request lookup; returns only the id; callable by `authenticated` |
| `create_bring_link(recipe uuid) → uuid` | Checks that `auth.uid()` may read the recipe (same rule as RLS), deletes expired links, inserts a link valid for 24 h; callable by `authenticated` |
| `get_recipe_by_bring_token(token uuid) → recipes` | Returns the recipe only while the link is not expired; callable by `anon` and `authenticated` |
| `consume_import_quota() → int` | Atomically checks the 24 h limit (10) for `auth.uid()`, inserts into `recipe_imports`, returns remaining; raises when exhausted. Called right before the AI call |
| `import_quota_remaining() → int` | For the import page |

### RLS
- `profiles`: select for `authenticated` (display name and avatar only; emails stay in `auth.users`); update self. `find_user_by_email` reads `auth.users` directly.
- `recipes`: select where `visibility = 'public'` or `owner_id = auth.uid()` or (`visibility = 'friends'` and `are_friends(auth.uid(), owner_id)`); insert/update/delete only owner.
- `friendships`: select where user is requester or addressee; insert only as requester with status `pending`; update to `accepted` only by addressee; delete by either party.
- `recipe_imports`, `bring_links`: no direct client access; only through functions.

## Bring! integration
- `POST /recipes/[id]/bring` reads the recipe through RLS (404 if not readable), then builds the recipe URL:
  - `public` recipe: `<origin>/recipes/<id>` (readable by Bring! without login).
  - `friends` or `private` recipe: `<origin>/r/<token>` from `create_bring_link`.
- It responds `303` to `https://api.getbring.com/rest/bringrecipes/deeplink?url=<recipe URL>&source=web&baseQuantity=<servings>&requestedQuantity=<requested>`.
- Reason for short-lived links: a permanent token in the deeplink would stay readable for everybody who once clicked Bring!, even after the owner makes the recipe private or a friendship ends. Bring! fetches the page within seconds, so 24 hours is ample.
- `/r/[token]` and public `/recipes/[id]` render the recipe and its JSON-LD: `name`, `image`, `description`, `recipeYield`, `prepTime`/`cookTime`/`totalTime` (ISO 8601), `recipeIngredient` as strings (`"200 g Mehl (gesiebt)"`), `recipeInstructions` as `HowToStep`.
- `/r/[token]` sends `X-Robots-Tag: noindex` and `Cache-Control: private, no-store`.

## Extraction pipeline
Port `lib/recipe-parser.ts`, `lib/openai.ts`, `lib/youtube.ts`, `lib/tiktok.ts` into `src/lib/extract/`, keep behavior, clean up:
- Remove debug logging of content.
- `safeFetch(url)`: only `http:`/`https:`; resolve DNS and reject loopback, private, link-local and metadata ranges (IPv4 and IPv6); follow at most 3 redirects and re-check each; timeout 10 s; abort above 3 MB.
- Prompt change: amounts are `null` when the source names none (see Data model). Everything else in the prompt stays.
- Error codes instead of message strings: `INVALID_URL`, `FETCH_FAILED`, `INSUFFICIENT_CONTENT`, `NOT_A_RECIPE`, `QUOTA_EXCEEDED`, `AI_FAILED`. The UI maps codes to German text.
- Quota is consumed right before the AI call (see Import).
- Search matches the stored Standard German names literally (case-insensitive). Swiss synonyms (Zucchetti, Rüebli, Peperoni) are a non-goal.

## Design system
- Tokens in `src/styles/global.css` under `@theme`: surface, surface-muted, text, text-muted, border, accent, accent-contrast, danger, success, radius, spacing scale. Light values on `:root`, dark values under `prefers-color-scheme: dark`.
- *(builder call)* Accent: one warm food color (e.g. a tomato or herb green). Must reach WCAG AA (4.5:1 text, 3:1 UI) in both themes. Do not copy Bring! branding.
- System font stack; no web font download.
- Mobile-first. Bottom tab bar under 768 px (`Rezepte`, `Importiere` as primary, `Freunde`), top bar from 768 px. Safe-area insets for installed PWA.
- Tap targets ≥ 44 px; visible `:focus-visible` ring; skip link; `prefers-reduced-motion` respected; only CSS transitions, no animation library.
- Images: plain `<img>` with `width`/`height`, `loading="lazy"`, `decoding="async"`, `referrerpolicy="no-referrer"`; the detail hero uses `fetchpriority="high"`.
- Components as `.astro` files: `Button`, `Chip`, `Card`, `RecipeCard`, `Field`, `Notice`, `Dialog`, `EmptyState`, `TabBar`, `TopBar`.

## PWA
- Keep `public/manifest.json` and icons; update name, colors and add `share_target`.
- *(builder call)* No service worker. Chrome and Safari install without one; it removes the session-sync complexity. Offline is a non-goal.

## Performance budget
- Pages without islands: 0 KB own JavaScript.
- Pages with islands: ≤ 15 KB gzip JavaScript in total.
- Lighthouse mobile on `/recipes/[id]`: Performance ≥ 95, Accessibility 100.

## Repository layout
```
src/
  actions/index.ts          recipe.importFromUrl, recipe.setVisibility, recipe.remove,
                            friends.request, friends.accept, friends.remove
  components/               .astro components + islands/*.tsx
  layouts/AppLayout.astro
  lib/extract/              ported extraction
  lib/supabase/             server client factory, browser client (only if needed), database.types.ts
  lib/recipe/               jsonLd.ts, scaling.ts, format.ts
  middleware.ts
  pages/                    see Routes
  styles/global.css
supabase/
  config.toml
  migrations/0001_init.sql
public/                     icons, manifest.json, placeholder-recipe.svg
```
Delete: `app/`, `components/`, `lib/` (after porting), `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `components.json`, `public/sw.js`, `scripts/get-auth-cookies.sh`, `PROJECT_SUMMARY.md`, `QUICK_START.md`. Rewrite `README.md` and fill `openspec/project.md`.

## Setup the owner does by hand
1. Create the Supabase project; `supabase link --project-ref …`; `supabase db push`.
2. Auth → URL configuration: Site URL (production domain) and the redirect allowlist from "Environments".
3. Auth → Providers: Google with client id and secret from Google Cloud (redirect URI from the Supabase dashboard).
4. Auth → Email templates: magic link points to `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` (the app sets `emailRedirectTo` to `<origin>/auth/confirm?next=…`). The same template lives in `supabase/templates/magic_link.html` for the local stack.
5. Vercel: set the environment variables listed above.
The README documents these steps.

## Verification
- `astro check` and `astro build` pass with no errors.
- Temporary Vitest tests for `safeFetch`, ingredient scaling and JSON-LD building, removed after they pass (owner rule).
- RLS checked with SQL as `anon`, owner, friend and stranger against the local Supabase stack (`supabase start`).
- Manual smoke test in the browser: login (magic link via the local mail catcher), import a website recipe, change visibility, open `/r/<token>` logged out, check that an expired token returns 404, friend request flow, mobile width 375 px, dark mode.
- Bring! end-to-end only on the production deployment (previews are protected).

## Left to the builder
- Exact token values and accent color within the contrast rule.
- Default `OPENAI_MODEL`.
- Wording of German UI texts beyond those named here.
