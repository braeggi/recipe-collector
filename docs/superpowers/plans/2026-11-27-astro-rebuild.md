# RecipeToBring Astro Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Next.js app with a lean Astro 7 SSR app on a new Supabase project with versioned schema and strict RLS.

**Architecture:** Astro renders every page on the server (Vercel adapter). Middleware creates a cookie-based Supabase client per request; all reads go through RLS, mutations through Astro Actions or small POST endpoints. Preact islands exist only for import progress and servings scaling.

**Tech Stack:** Astro 7, `@astrojs/vercel`, `@astrojs/preact`, Tailwind CSS 4 (Vite plugin), `@supabase/ssr`, `@supabase/supabase-js`, Supabase CLI (npm devDependency), OpenAI SDK, cheerio, Vitest (temporary tests only).

**Spec:** `openspec/changes/refactor-astro-rebuild/design.md`, `proposal.md` and `specs/*/spec.md` in the same folder. Read the design before every task.

## Prerequisites (owner, once)

- Node ≥ 22.23.4: `nvm install 24 && nvm use 24` (any version satisfying Astro 7's engine floor).
- A Docker runtime (OrbStack or Docker Desktop) for the local Supabase stack (`npx supabase start`). Tasks 3, 5 and later depend on it.
- No remote Supabase project is needed until Task 14.

## Global Constraints

- Node ≥ 22.23.4, pinned in `.nvmrc` and `package.json#engines`.
- `output: 'server'`; no service-role key anywhere in `src/`.
- Environment: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL` (optional), `YOUTUBE_API_KEY` (optional), validated with `astro:env`. No placeholder fallbacks. No `SITE_URL`; absolute URLs come from `Astro.url.origin` / `context.url.origin`.
- Path alias `@/*` → `src/*`.
- UI copy in Swiss German; extracted recipe content in Swiss Standard German (ss, no ß); code, identifiers and docs in English.
- No code comments unless strictly necessary (owner rule).
- No permanent test files (owner rule). Every task writes its tests in `tests/tmp/`, runs them, and deletes them in its last step. `tests/tmp/` is in `.gitignore`.
- No commits, pushes or branches (owner rule). Each task ends with a checkpoint instead.
- No React, Radix, ShadCN, framer-motion, motion, Aceternity, service worker, `idb`.
- JavaScript budget: 0 KB own JS on pages without islands; ≤ 15 KB gzip per page with islands.
- WCAG AA contrast, tap targets ≥ 44 px, visible `:focus-visible`, `prefers-reduced-motion` respected.
- Quota: 10 imports per rolling 24 h, consumed right before the AI call.
- Bring! links: 24 h validity; public recipes use `<origin>/recipes/<id>`.
- Bring! deeplink base: `https://api.getbring.com/rest/bringrecipes/deeplink`.

## Review Focus

1. AI returns odd numbers (servings `0`, negative times, `NaN`) → values are normalized before insert (servings default 4, clamp 1–99; times `null` if < 0). Test in Task 7 (`normalizeExtractedRecipe`).
2. JSON-LD image is relative, protocol-relative, an array or an `ImageObject` → stored as an absolute `https` URL or `null`. Test in Task 7 (`resolveImageUrl`).
3. Search text with PostgREST or LIKE specials (`,`, `(`, `)`, `%`, `_`, `\`) → matched literally, no query error. Test in Task 10 (`escapeLike`).
4. Double tap on "Importiere" → one request, one quota unit. Manual check in Task 9, step "Verify double submit".
5. Session expired between page load and action → actions answer `UNAUTHORIZED`, the island sends the user to `/login?redirect=…`. Test in Task 4 (`requireUser`).

---

### Task 1: Clean slate and Astro scaffold

**Files:**
- Delete: `app/`, `components/`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `components.json`, `public/sw.js`, `scripts/`, `PROJECT_SUMMARY.md`, `QUICK_START.md`, `package-lock.json`, `node_modules/`
- Move (keep for porting in Task 7): `lib/` → `legacy/lib/` (deleted at the end of Task 7)
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `.nvmrc`, `.env.example`, `vitest.config.ts`, `src/env.d.ts`, `src/pages/index.astro` (placeholder, replaced in Task 14)
- Modify: `.gitignore` (remove Next entries; add `.astro/`, `.vercel/`, `dist/`, `tests/tmp/`, `supabase/.temp/`)

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `preview`, `check` (`astro check`), `test` (`vitest run`), `db:types` (`supabase gen types typescript --local > src/lib/supabase/database.types.ts`); env names from Global Constraints via `astro:env/client` and `astro:env/server`.

- [ ] **Step 1: Delete and move the files listed above**

- [ ] **Step 2: Create `package.json`** with `"type": "module"`, `"engines": { "node": ">=22.23.4" }`, the scripts above, dependencies `astro`, `@astrojs/vercel`, `@astrojs/preact`, `preact`, `@supabase/ssr`, `@supabase/supabase-js`, `openai`, `cheerio`, and devDependencies `tailwindcss`, `@tailwindcss/vite`, `@astrojs/check`, `typescript`, `vitest`, `supabase`. Install with `npm install` so exact current versions land in the lockfile.

- [ ] **Step 3: Create `astro.config.mjs`**: `output: 'server'`, `adapter: vercel()`, `integrations: [preact()]`, `vite.plugins: [tailwindcss()]`, `env.schema` with:
  - `PUBLIC_SUPABASE_URL`: client, public, string (url)
  - `PUBLIC_SUPABASE_PUBLISHABLE_KEY`: client, public, string
  - `OPENAI_API_KEY`: server, secret, string
  - `OPENAI_MODEL`: server, secret, string, optional, default `gpt-5-mini` (verify on the OpenAI models page that it exists and supports structured outputs; otherwise use the current cheapest model that does)
  - `YOUTUBE_API_KEY`: server, secret, string, optional

- [ ] **Step 4: Create `tsconfig.json`** extending `astro/tsconfigs/strict` with `jsxImportSource: "preact"` and `paths: { "@/*": ["src/*"] }`; `.nvmrc` with `24`; `.env.example` listing the five variables with empty values; `vitest.config.ts` using `getViteConfig` from `astro/config` with `test.include: ['tests/tmp/**/*.test.ts']`.

- [ ] **Step 5: Create a placeholder `src/pages/index.astro`** rendering `<h1>RecipeToBring</h1>`.

- [ ] **Step 6: Verify**

Run: `npm run check && npm run build`
Expected: `0 errors`, build finishes and writes `.vercel/output/`.

- [ ] **Step 7: Checkpoint** — `git status` shows only the deletions, the move and the new files of this task.

---

### Task 2: Design system and app layout

**Files:**
- Create: `src/styles/global.css`, `src/layouts/AppLayout.astro`, `src/components/ui/{Button,Chip,Card,Field,Notice,Dialog,EmptyState,Icon}.astro`, `src/components/nav/{TopBar,TabBar}.astro`, `src/lib/notices.ts`, `src/pages/dev/ui.astro` (temporary showcase, deleted in step 7)
- Test: `tests/tmp/notices.test.ts`

**Interfaces:**
- Consumes: none.
- Produces:
  - `AppLayout` props: `{ title: string; user: { displayName: string; avatarUrl: string | null } | null; active?: 'recipes' | 'new' | 'friends'; notice?: string | null }`; slots: default, `head` (for JSON-LD and meta).
  - `Button` props: `{ variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; href?: string; type?: 'button' | 'submit'; name?: string; value?: string; disabled?: boolean; full?: boolean }`.
  - `Chip` props: `{ href: string; selected: boolean }`.
  - `Field` props: `{ label: string; name: string; type?: string; value?: string; error?: string | null; hint?: string | null; inputmode?: string; autofocus?: boolean; required?: boolean }`.
  - `Notice` props: `{ tone: 'info' | 'success' | 'error'; text: string }`.
  - `Dialog` props: `{ id: string; title: string }`; opened by any `<button commandfor={id} command="show-modal">` (Invoker Commands) with a 10-line inline `<script>` fallback for browsers without `commandfor`.
  - `EmptyState` props: `{ title: string; text: string; actionLabel?: string; actionHref?: string }`.
  - `Icon` props: `{ name: 'book' | 'plus' | 'users' | 'clock' | 'servings' | 'chef' | 'link' | 'trash' | 'cart' | 'search' | 'logout'; size?: number }` with inline SVG paths (copy from Lucide, ISC licence).
  - `noticeFor(key: string | null): { tone: 'info' | 'success' | 'error'; text: string } | null`.

- [ ] **Step 1: Write the failing test** `tests/tmp/notices.test.ts`

```ts
expect(noticeFor('imported')).toEqual({ tone: 'success', text: 'Gspeicheret als privat.' })
expect(noticeFor('deleted')).toEqual({ tone: 'success', text: 'Rezept glöscht.' })
expect(noticeFor('link-sent')).toEqual({ tone: 'info', text: 'Mir händ dir en Link per E-Mail gschickt.' })
expect(noticeFor('auth-error')).toEqual({ tone: 'error', text: 'De Link isch ungültig oder abgloffe. Fordere en neue aa.' })
expect(noticeFor('unknown')).toBeNull()
expect(noticeFor(null)).toBeNull()
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement `noticeFor` in `src/lib/notices.ts`** as a `Record` lookup with the four keys above.

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Implement tokens and components**
  - `global.css`: `@import "tailwindcss";` then `@theme` tokens `--color-surface`, `--color-surface-muted`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-accent`, `--color-accent-contrast`, `--color-danger`, `--color-success`, `--radius-card`, `--radius-control`. Light values on `:root`, dark values under `@media (prefers-color-scheme: dark)`. System font stack. Global `:focus-visible` ring with the accent color. `@media (prefers-reduced-motion: reduce)` sets transitions to `none`.
  - Accent: one warm food color reaching 4.5:1 against both surfaces for text and 3:1 for UI.
  - `AppLayout`: `<html lang="de-CH">`, viewport meta with `viewport-fit=cover`, manifest and icon links, theme-color for both schemes, skip link "Zum Inhalt" to `#main`, `TopBar` (≥ 768 px), `TabBar` (< 768 px, fixed bottom, `padding-bottom: env(safe-area-inset-bottom)`), `Notice` when `noticeFor(notice)` returns a value. TopBar shows a sign-out form (`POST /auth/logout`) for signed-in users and a "Aamälde" link otherwise.
  - TabBar items: `Rezepte` (`/recipes`), `Importiere` (`/recipes/new`, primary style), `Fründe` (`/friends`); `aria-current="page"` on the active item. All targets ≥ 44 px.

- [ ] **Step 6: Verify visually** — `npm run dev`, open `/dev/ui` (renders every component variant) at 375 px and 1280 px, light and dark. Check: no horizontal scroll, focus ring on every interactive element via Tab, contrast of accent text with a contrast checker ≥ 4.5:1 in both themes.

- [ ] **Step 7: Clean up** — delete `src/pages/dev/ui.astro` and `tests/tmp/notices.test.ts`; `npm run check` → `0 errors`.

- [ ] **Step 8: Checkpoint** — `git status` lists only this task's files.

---

### Task 3: Supabase schema, RLS and types

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/20261127000000_init.sql`, `supabase/templates/magic_link.html`, `src/lib/supabase/database.types.ts` (generated)
- Test: `supabase/tests/rls.test.sql` (pgTAP, temporary)

**Interfaces:**
- Produces (SQL, all in schema `public`):
  - enums `source_type ('website','youtube','tiktok')`, `difficulty ('easy','medium','hard')`, `visibility ('private','friends','public')`, `friendship_status ('pending','accepted')`
  - `profiles(id uuid pk references auth.users on delete cascade, display_name text not null, avatar_url text, created_at timestamptz default now())`
  - `recipes(id uuid pk default gen_random_uuid(), owner_id uuid not null references profiles(id) on delete cascade, title text not null, description text, image_url text, source_url text not null, source_type source_type not null, servings int not null default 4 check (servings between 1 and 99), prep_time int, cook_time int, total_time int, difficulty difficulty, ingredients jsonb not null, instructions jsonb not null, tags text[] not null default '{}', visibility visibility not null default 'private', search_text text not null default '', created_at timestamptz default now(), updated_at timestamptz default now())`; indexes on `(owner_id)`, `(created_at desc)`, GIN on `tags`, GIN `gin_trgm_ops` on `search_text`
  - `bring_links(token uuid pk default gen_random_uuid(), recipe_id uuid not null references recipes on delete cascade, created_by uuid not null references profiles(id) on delete cascade, expires_at timestamptz not null default now() + interval '24 hours')`
  - `recipe_imports(id uuid pk default gen_random_uuid(), user_id uuid not null references profiles(id) on delete cascade, created_at timestamptz not null default now())`; index `(user_id, created_at desc)`
  - `friendships(id uuid pk default gen_random_uuid(), requester_id uuid not null references profiles(id) on delete cascade, addressee_id uuid not null references profiles(id) on delete cascade, status friendship_status not null default 'pending', created_at timestamptz default now(), check (requester_id <> addressee_id))`; unique index on `(least(requester_id, addressee_id), greatest(requester_id, addressee_id))`
  - functions: `are_friends(a uuid, b uuid) returns boolean`, `can_read_recipe(r recipes) returns boolean`, `find_user_by_email(email text) returns uuid`, `create_bring_link(recipe uuid) returns uuid`, `get_recipe_by_bring_token(token uuid) returns setof recipes`, `consume_import_quota() returns int`, `import_quota_remaining() returns int`, `visible_tags(max_count int default 30) returns setof text`
  - triggers: `on_auth_user_created` (profile), `recipes_set_updated_at`, `recipes_set_search_text`
  - `Database` type exported from `src/lib/supabase/database.types.ts`

- [ ] **Step 1: Init** — `npx supabase init`; in `config.toml` set `[auth] site_url = "http://localhost:4321"`, `additional_redirect_urls = ["http://localhost:4321/**"]`, `[auth.email.template.magic_link] subject = "Din Aamälde-Link"`, `content_path = "./supabase/templates/magic_link.html"`. Template body: a link to `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` with the text "Jetzt aamälde".

- [ ] **Step 2: Write the failing pgTAP test** `supabase/tests/rls.test.sql`. Setup inserts four users into `auth.users` (owner, friend, stranger, pending) — the profile trigger creates profiles — an accepted friendship owner↔friend, a pending one owner→pending, and three recipes of owner (`private`, `friends`, `public`). Helper: `set local role authenticated; set local request.jwt.claims = '{"sub":"<uuid>"}'` per actor, `set local role anon` for anon. Assertions:
  - anon sees exactly the public recipe
  - stranger sees exactly the public recipe
  - pending user sees exactly the public recipe
  - friend sees friends + public
  - owner sees all three
  - stranger `update recipes set title='x'` affects 0 rows; `delete` affects 0 rows
  - stranger cannot insert a recipe with `owner_id` = owner (`throws_ok`)
  - `create_bring_link(<private id>)` as stranger throws; as owner returns a uuid
  - `get_recipe_by_bring_token(<token>)` as anon returns 1 row; after `update bring_links set expires_at = now() - interval '1 minute'` returns 0 rows
  - `consume_import_quota()` as owner returns `9`, `8`, … `0` on ten calls; the eleventh throws `QUOTA_EXCEEDED`; `import_quota_remaining()` then returns `0`
  - `find_user_by_email('FRIEND@example.com')` as owner returns friend's id (case-insensitive); as anon throws (no execute grant)
  - friend cannot `update friendships set status='accepted'` on a row where friend is the requester; addressee can
  - anon cannot select from `profiles`, `friendships`, `bring_links`, `recipe_imports`
  - a new auth user with `raw_user_meta_data = '{}'` and email `anna@example.com` gets profile display name `anna`
  - recipe insert with ingredient `{"name":"Zucchini"}` and title `Suppe` sets `search_text` containing `zucchini` and `suppe`

- [ ] **Step 3: Run** `npx supabase start && npx supabase test db` — Expected: FAIL (relations missing).

- [ ] **Step 4: Write the migration.** Enable `pg_trgm`. All functions `security definer`, `set search_path = ''`, fully qualified names; revoke execute from `public`, grant to `authenticated` (and `anon` only for `get_recipe_by_bring_token`). RLS enabled on every table; policies per design "RLS". `recipes` select policy uses `public.can_read_recipe(recipes)`. `profiles` select only `to authenticated using (true)`; update `using (id = auth.uid())`. `recipe_imports` and `bring_links` get no policies (functions only). `friendships`: select where `auth.uid() in (requester_id, addressee_id)`; insert `with check (requester_id = auth.uid() and status = 'pending')`; update `using (addressee_id = auth.uid()) with check (status = 'accepted')`; delete where party. Bodies the signatures do not determine:

```sql
create function public.can_read_recipe(r public.recipes) returns boolean
language sql stable security definer set search_path = '' as $$
  select r.visibility = 'public'
      or r.owner_id = auth.uid()
      or (r.visibility = 'friends' and public.are_friends(auth.uid(), r.owner_id))
$$;

create function public.consume_import_quota() returns int
language plpgsql security definer set search_path = '' as $$
declare used int;
begin
  if auth.uid() is null then raise exception 'UNAUTHORIZED'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  select count(*) into used from public.recipe_imports
   where user_id = auth.uid() and created_at > now() - interval '24 hours';
  if used >= 10 then raise exception 'QUOTA_EXCEEDED'; end if;
  insert into public.recipe_imports(user_id) values (auth.uid());
  return 10 - used - 1;
end $$;

create function public.set_search_text() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.search_text := lower(concat_ws(' ', new.title, array_to_string(new.tags, ' '),
    (select string_agg(i->>'name', ' ') from jsonb_array_elements(new.ingredients) i)));
  return new;
end $$;
```

  `handle_new_user`: `display_name = coalesce(meta->>'full_name', meta->>'name', split_part(new.email, '@', 1))`, `avatar_url = meta->>'avatar_url'`. `create_bring_link`: raise `NOT_FOUND` unless a recipe with that id exists and `can_read_recipe` is true; delete expired rows; insert and return the token. `visible_tags`: `unnest(tags)` over recipes where `can_read_recipe`, grouped, ordered by count desc then tag, limited.

- [ ] **Step 5: Run** `npx supabase db reset && npx supabase test db` — Expected: all tests PASS.

- [ ] **Step 6: Generate types** — `npm run db:types`; file exists and exports `Database`.

- [ ] **Step 7: Clean up** — delete `supabase/tests/rls.test.sql`.

- [ ] **Step 8: Checkpoint** — `git status` lists only this task's files.

---

### Task 4: Supabase client, middleware and route protection

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/auth/redirect.ts`, `src/lib/auth/guard.ts`, `src/middleware.ts`
- Modify: `src/env.d.ts` (`App.Locals`)
- Test: `tests/tmp/auth.test.ts`

**Interfaces:**
- Consumes: `Database` (Task 3).
- Produces:
  - `createSupabaseServerClient(context: { request: Request; cookies: AstroCookies }): SupabaseClient<Database>` — `createServerClient` with `cookies.getAll` from `parseCookieHeader(request.headers.get('Cookie') ?? '')` and `setAll` writing each cookie through `context.cookies.set(name, value, options)`.
  - `App.Locals`: `{ supabase: SupabaseClient<Database>; user: User | null }`.
  - `safeRedirectPath(value: string | null | undefined, fallback?: string): string` (fallback default `'/recipes'`).
  - `isProtectedPath(pathname: string): boolean`.
  - `requireUser(locals: App.Locals): User` — throws `ActionError({ code: 'UNAUTHORIZED' })`.

- [ ] **Step 1: Write the failing tests**

```ts
expect(safeRedirectPath('/recipes/new')).toBe('/recipes/new')
expect(safeRedirectPath('/friends?x=1')).toBe('/friends?x=1')
expect(safeRedirectPath('https://evil.example')).toBe('/recipes')
expect(safeRedirectPath('//evil.example')).toBe('/recipes')
expect(safeRedirectPath('/\\evil.example')).toBe('/recipes')
expect(safeRedirectPath(null)).toBe('/recipes')
expect(isProtectedPath('/recipes')).toBe(true)
expect(isProtectedPath('/recipes/new')).toBe(true)
expect(isProtectedPath('/friends')).toBe(true)
expect(isProtectedPath('/recipes/123e4567-e89b-12d3-a456-426614174000')).toBe(false)
expect(isProtectedPath('/recipes/123/bring')).toBe(false)
expect(isProtectedPath('/r/abc')).toBe(false)
expect(isProtectedPath('/')).toBe(false)
expect(() => requireUser({ user: null } as App.Locals)).toThrow(/UNAUTHORIZED/)
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.

- [ ] **Step 3: Implement** the three helpers. `safeRedirectPath` accepts only values starting with a single `/` and not `//` or `/\`. `isProtectedPath`: exact `/recipes`, `/recipes/new`, `/friends`.

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Implement `src/middleware.ts`** with `defineMiddleware`: create the client, `locals.user = (await supabase.auth.getUser()).data.user`, and for protected paths without user redirect to `/login?redirect=<encoded pathname+search>`.

- [ ] **Step 6: Verify** — `npm run dev` with `.env` pointing to the local stack (`npx supabase status` prints URL and publishable key); `curl -sI localhost:4321/recipes` → `302` with `location: /login?redirect=%2Frecipes`.

- [ ] **Step 7: Clean up and checkpoint** — delete `tests/tmp/auth.test.ts`; `npm run check` → `0 errors`; `git status` lists only this task's files.

---

### Task 5: Authentication pages

**Files:**
- Create: `src/pages/login.astro`, `src/pages/auth/google.ts`, `src/pages/auth/magic-link.ts`, `src/pages/auth/callback.ts`, `src/pages/auth/confirm.ts`, `src/pages/auth/logout.ts`

**Interfaces:**
- Consumes: `locals.supabase`, `safeRedirectPath`, `AppLayout`, `Field`, `Button`, `Notice`, `noticeFor`.
- Produces: routes per design. Query params on `/login`: `redirect`, `notice` (`link-sent` | `auth-error`), `error` (`email`).

- [ ] **Step 1: `/login`** — signed-in users are redirected to `safeRedirectPath(redirect)`. Heading "Aamälde". Form 1: `POST /auth/google` with hidden `redirect`, button "Mit Google aamälde". Divider "oder". Form 2: `POST /auth/magic-link` with hidden `redirect`, `Field` label "E-Mail", `type="email"`, `autocomplete="email"`, `required`, button "Link schicke". When `error=email`: field error "Bitte gib e gültigi E-Mail-Adresse ii."

- [ ] **Step 2: `POST /auth/google`** — `signInWithOAuth({ provider: 'google', options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeRedirectPath(redirect))}` } })`; redirect `303` to `data.url`; on error `303` to `/login?notice=auth-error`.

- [ ] **Step 3: `POST /auth/magic-link`** — validate email (simple `@` and length ≤ 254); invalid → `303 /login?error=email`. `signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(safeRedirectPath(redirect))}` } })`; success → `303 /login?notice=link-sent`; error → `303 /login?notice=auth-error`.

- [ ] **Step 4: `GET /auth/callback`** — `exchangeCodeForSession(code)`; success → `303 safeRedirectPath(next)`; missing code or error → `303 /login?notice=auth-error`.

- [ ] **Step 5: `GET /auth/confirm`** — `verifyOtp({ token_hash, type: 'email' })`; success → `303 safeRedirectPath(next)`; error → `303 /login?notice=auth-error`.

- [ ] **Step 6: `POST /auth/logout`** — `signOut()`; `303 /`.

- [ ] **Step 7: Verify in the browser** — open `/login`, submit an email, open the local mail catcher (`npx supabase status` → Mailpit/Inbucket URL), click the link → lands on `/recipes` (404 for now is fine) with a session cookie; `/login` now redirects away; sign out via `curl -X POST` or the TopBar form → `/`. Tamper with the token in the link → `/login` shows "De Link isch ungültig oder abgloffe. Fordere en neue aa." Google is verified on production (Task 14).

- [ ] **Step 8: Checkpoint** — `npm run check` → `0 errors`; `git status` lists only this task's files.

---

### Task 6: Safe fetching of user URLs

**Files:**
- Create: `src/lib/extract/errors.ts`, `src/lib/extract/safe-fetch.ts`
- Test: `tests/tmp/safe-fetch.test.ts`

**Interfaces:**
- Produces:
  - `type ExtractErrorCode = 'INVALID_URL' | 'FETCH_FAILED' | 'INSUFFICIENT_CONTENT' | 'NOT_A_RECIPE' | 'QUOTA_EXCEEDED' | 'AI_FAILED'`
  - `class ExtractError extends Error { readonly code: ExtractErrorCode }` (constructor `(code, detail?: string)`)
  - `isPublicAddress(ip: string): boolean`
  - `safeFetch(url: string, options?: { timeoutMs?: number; maxBytes?: number; maxRedirects?: number; lookup?: (host: string) => Promise<string[]>; fetchImpl?: typeof fetch }): Promise<{ finalUrl: string; contentType: string; body: string }>` — defaults `10_000`, `3 * 1024 * 1024`, `3`, `dns.promises.lookup(host, { all: true })` mapped to addresses, global `fetch`.

- [ ] **Step 1: Write the failing tests**

```ts
for (const ip of ['127.0.0.1','10.1.2.3','172.16.0.1','172.31.255.255','192.168.1.1','169.254.169.254','0.0.0.0','100.64.0.1','::1','fc00::1','fd12::1','fe80::1','::ffff:127.0.0.1','::'])
  expect(isPublicAddress(ip)).toBe(false)
for (const ip of ['93.184.216.34','172.32.0.1','2606:4700::1111'])
  expect(isPublicAddress(ip)).toBe(true)

await expect(safeFetch('ftp://example.com')).rejects.toMatchObject({ code: 'INVALID_URL' })
await expect(safeFetch('not a url')).rejects.toMatchObject({ code: 'INVALID_URL' })
await expect(safeFetch('http://169.254.169.254/latest/meta-data')).rejects.toMatchObject({ code: 'INVALID_URL' })
await expect(safeFetch('https://internal.test', { lookup: async () => ['10.0.0.5'] })).rejects.toMatchObject({ code: 'INVALID_URL' })
// redirect to private address → FETCH_FAILED
const fetchImpl = vi.fn().mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }))
await expect(safeFetch('https://example.com', { lookup: async h => h === 'example.com' ? ['93.184.216.34'] : ['127.0.0.1'], fetchImpl })).rejects.toMatchObject({ code: 'FETCH_FAILED' })
// four redirects with maxRedirects 3 → FETCH_FAILED
// body of 4 MB → FETCH_FAILED
// fetchImpl that never resolves, timeoutMs 50 → FETCH_FAILED
// 200 text/html "<h1>ok</h1>" → { finalUrl: 'https://example.com/', contentType: 'text/html', body: '<h1>ok</h1>' }
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.

- [ ] **Step 3: Implement** with `redirect: 'manual'`, an `AbortController` for the timeout, and a streamed body reader that aborts above `maxBytes`. Resolve and check every hop, IPv4-mapped IPv6 included. Literal IPs in the URL are checked without lookup. User agent: a desktop browser string as in the legacy code.

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Clean up and checkpoint** — delete the test; `npm run check` → `0 errors`.

---

### Task 7: Port the extraction pipeline

**Files:**
- Create: `src/lib/recipe/types.ts`, `src/lib/extract/source.ts`, `src/lib/extract/website.ts`, `src/lib/extract/youtube.ts`, `src/lib/extract/tiktok.ts`, `src/lib/extract/ai.ts`, `src/lib/extract/normalize.ts`, `src/lib/extract/messages.ts`, `src/lib/extract/index.ts`
- Delete at the end: `legacy/`
- Test: `tests/tmp/extract.test.ts`

**Interfaces:**
- Consumes: `safeFetch`, `ExtractError` (Task 6); legacy code in `legacy/lib/` as behavior reference (prompt, YouTube/TikTok fetching, "recipe in bio" phrases, minimum description lengths 100/50).
- Produces:
  - `type SourceType = 'website' | 'youtube' | 'tiktok'`
  - `type Ingredient = { name: string; amount: number | null; unit: string | null; note: string | null }`
  - `type Instruction = { step: number; text: string }`
  - `type ExtractedRecipe = { title: string; description: string | null; servings: number; prep_time: number | null; cook_time: number | null; total_time: number | null; difficulty: 'easy' | 'medium' | 'hard' | null; ingredients: Ingredient[]; instructions: Instruction[]; tags: string[] }`
  - `type ImportedRecipe = ExtractedRecipe & { source_url: string; source_type: SourceType; image_url: string | null }`
  - `detectSourceType(url: string): SourceType`
  - `findJsonLdRecipe(html: string): Record<string, unknown> | null`
  - `resolveImageUrl(image: unknown, pageUrl: string): string | null`
  - `assertVideoHasRecipe(description: string, sourceType: 'youtube' | 'tiktok'): void` (throws `INSUFFICIENT_CONTENT`)
  - `normalizeExtractedRecipe(raw: unknown): ExtractedRecipe` (throws `NOT_A_RECIPE` when there are no ingredients, `AI_FAILED` when the shape is invalid)
  - `extractRecipeWithAi(content: string, sourceType: SourceType): Promise<unknown>`
  - `extractErrorMessage(code: ExtractErrorCode): string`
  - `extractRecipe(url: string, beforeAiCall: () => Promise<void>): Promise<ImportedRecipe>`

- [ ] **Step 1: Write the failing tests**

```ts
expect(detectSourceType('https://youtu.be/abc')).toBe('youtube')
expect(detectSourceType('https://www.youtube.com/shorts/abc')).toBe('youtube')
expect(detectSourceType('https://vm.tiktok.com/xyz')).toBe('tiktok')
expect(detectSourceType('https://www.bettybossi.ch/de/Rezept/1')).toBe('website')

const html = (ld: unknown) => `<script type="application/ld+json">${JSON.stringify(ld)}</script>`
expect(findJsonLdRecipe(html({ '@type': 'Recipe', name: 'A' }))?.name).toBe('A')
expect(findJsonLdRecipe(html({ '@graph': [{ '@type': 'WebPage' }, { '@type': 'Recipe', name: 'B' }] }))?.name).toBe('B')
expect(findJsonLdRecipe(html([{ '@type': 'Recipe', name: 'C' }]))?.name).toBe('C')
expect(findJsonLdRecipe(html({ '@type': ['Recipe', 'NewsArticle'], name: 'D' }))?.name).toBe('D')
expect(findJsonLdRecipe('<script type="application/ld+json">{broken</script>')).toBeNull()

expect(resolveImageUrl('/img/a.jpg', 'https://x.ch/r/1')).toBe('https://x.ch/img/a.jpg')
expect(resolveImageUrl('//cdn.x.ch/a.jpg', 'https://x.ch/r/1')).toBe('https://cdn.x.ch/a.jpg')
expect(resolveImageUrl(['https://x.ch/1.jpg', 'https://x.ch/2.jpg'], 'https://x.ch')).toBe('https://x.ch/1.jpg')
expect(resolveImageUrl({ '@type': 'ImageObject', url: 'https://x.ch/o.jpg' }, 'https://x.ch')).toBe('https://x.ch/o.jpg')
expect(resolveImageUrl('javascript:alert(1)', 'https://x.ch')).toBeNull()
expect(resolveImageUrl(undefined, 'https://x.ch')).toBeNull()

expect(() => assertVideoHasRecipe('short', 'youtube')).toThrow(expect.objectContaining({ code: 'INSUFFICIENT_CONTENT' }))
expect(() => assertVideoHasRecipe('x'.repeat(200) + ' recipe in bio', 'youtube')).toThrow(expect.objectContaining({ code: 'INSUFFICIENT_CONTENT' }))
expect(() => assertVideoHasRecipe('x'.repeat(200), 'youtube')).not.toThrow()

const base = { title: 'T', description: null, servings: 4, prep_time: 10, cook_time: 20, total_time: 30, difficulty: 'easy', ingredients: [{ name: 'Salz', amount: null, unit: null, note: null }], instructions: [{ step: 1, text: 'Kochen' }], tags: [] }
expect(normalizeExtractedRecipe({ ...base, servings: 0 }).servings).toBe(4)
expect(normalizeExtractedRecipe({ ...base, servings: 250 }).servings).toBe(99)
expect(normalizeExtractedRecipe({ ...base, prep_time: -5 }).prep_time).toBeNull()
expect(normalizeExtractedRecipe({ ...base, total_time: null }).total_time).toBe(30)
expect(normalizeExtractedRecipe({ ...base, ingredients: [{ name: 'Mehl', amount: Number.NaN, unit: 'g', note: null }] }).ingredients[0].amount).toBeNull()
expect(() => normalizeExtractedRecipe({ ...base, ingredients: [] })).toThrow(expect.objectContaining({ code: 'NOT_A_RECIPE' }))
expect(() => normalizeExtractedRecipe({ nope: true })).toThrow(expect.objectContaining({ code: 'AI_FAILED' }))

expect(extractErrorMessage('QUOTA_EXCEEDED')).toBe('Du häsch hüt alli 10 Importe bruucht. Morn gaht’s wiiter.')
```

  (`total_time` falls back to `prep_time + cook_time` when both are numbers.)

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.

- [ ] **Step 3: Implement the pure helpers** (`source.ts`, `website.ts#findJsonLdRecipe`, `normalize.ts`, `messages.ts`). Exact copy for `extractErrorMessage`:

| Code | Text |
|---|---|
| `INVALID_URL` | Das isch kei gültigi Webadresse. |
| `FETCH_FAILED` | D Siite het sich nöd lah lade. Probier’s spöter nomal oder mit emne andere Link. |
| `INSUFFICIENT_CONTENT` | I däm Video staht kes ganzes Rezept. Nimm de Rezept-Link us de Beschriibig oder de Bio. |
| `NOT_A_RECIPE` | Uf dere Siite han i kes Rezept gfunde. |
| `QUOTA_EXCEEDED` | Du häsch hüt alli 10 Importe bruucht. Morn gaht’s wiiter. |
| `AI_FAILED` | S Rezept het sich nöd lah uswerte. Probier’s nomal. |

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Port I/O modules** — `website.ts#readWebsite(url): Promise<{ content: string; image: string | null; title: string }>` uses `safeFetch`, JSON-LD first, else cleaned page text (as legacy) capped at 15 000 characters. `youtube.ts` and `tiktok.ts` keep the legacy behavior (fixed API hosts, plain `fetch`), return `{ title, description, thumbnail }`, and call `assertVideoHasRecipe`. `ai.ts` uses `OPENAI_MODEL` and `OPENAI_API_KEY` from `astro:env/server`, keeps the legacy system prompt and JSON schema with these changes: fields `note`, `step`, `text`; `amount` and `unit` are `["number","null"]` / `["string","null"]`; prompt says "If the source gives no quantity, set amount and unit to null. Never estimate quantities." No content logging. OpenAI errors → `AI_FAILED`.

- [ ] **Step 6: Implement `extractRecipe`** — detect source → read content (pre-AI errors thrown here consume no quota) → `await beforeAiCall()` → AI → `normalizeExtractedRecipe` → title fallback to source title → `resolveImageUrl`.

- [ ] **Step 7: Verify manually** — temporary script `tests/tmp/try-extract.ts` run with `npx vite-node` (or a Vitest test without assertions) against one website with JSON-LD (e.g. a Betty Bossi or Swissmilk recipe) and one YouTube recipe video; output has ingredients and steps in German. Delete the script.

- [ ] **Step 8: Clean up and checkpoint** — delete `tests/tmp/extract.test.ts` and `legacy/`; `npm run check` → `0 errors`.

---

### Task 8: Recipe formatting, scaling and JSON-LD

**Files:**
- Create: `src/lib/recipe/scaling.ts`, `src/lib/recipe/format.ts`, `src/lib/recipe/json-ld.ts`, `src/lib/bring.ts`
- Test: `tests/tmp/recipe.test.ts`

**Interfaces:**
- Consumes: `Ingredient`, `Instruction` (Task 7), `Database` row type `Tables<'recipes'>`.
- Produces:
  - `scaleAmount(amount: number | null, base: number, target: number): number | null`
  - `formatAmount(value: number): string` (`Intl.NumberFormat('de-CH', { maximumFractionDigits: 2 })`)
  - `formatIngredient(ingredient: Ingredient, amount?: number | null): string`
  - `formatMinutes(minutes: number | null): string | null`
  - `isoDuration(minutes: number | null): string | undefined`
  - `buildRecipeJsonLd(recipe: Tables<'recipes'>): Record<string, unknown>`
  - `parseServings(value: unknown, fallback: number): number` (integer, clamp 1–99)
  - `bringDeeplink(recipeUrl: string, base: number, requested: number): string`

- [ ] **Step 1: Write the failing tests**

```ts
expect(scaleAmount(200, 4, 8)).toBe(400)
expect(scaleAmount(1, 3, 2)).toBeCloseTo(0.6667, 3)
expect(scaleAmount(null, 4, 8)).toBeNull()
expect(formatAmount(0.6666)).toBe('0.67')
expect(formatAmount(400)).toBe('400')
expect(formatIngredient({ name: 'Mehl', amount: 200, unit: 'g', note: 'gesiebt' })).toBe('200 g Mehl (gesiebt)')
expect(formatIngredient({ name: 'Salz', amount: null, unit: null, note: null })).toBe('Salz')
expect(formatIngredient({ name: 'Eier', amount: 2, unit: null, note: null })).toBe('2 Eier')
expect(formatIngredient({ name: 'Mehl', amount: 200, unit: 'g', note: null }, 400)).toBe('400 g Mehl')
expect(formatMinutes(75)).toBe('1 h 15 min')
expect(formatMinutes(30)).toBe('30 min')
expect(formatMinutes(null)).toBeNull()
expect(isoDuration(75)).toBe('PT75M')
expect(isoDuration(null)).toBeUndefined()
const ld = buildRecipeJsonLd(sampleRecipe) // servings 4, one ingredient 200 g Mehl (gesiebt), one step
expect(ld['@type']).toBe('Recipe')
expect(ld.recipeYield).toBe('4')
expect(ld.recipeIngredient).toEqual(['200 g Mehl (gesiebt)'])
expect(ld.recipeInstructions).toEqual([{ '@type': 'HowToStep', position: 1, text: 'Mischen' }])
expect(parseServings('6', 4)).toBe(6)
expect(parseServings('0', 4)).toBe(1)
expect(parseServings('abc', 4)).toBe(4)
expect(parseServings('500', 4)).toBe(99)
const url = new URL(bringDeeplink('https://app.example/r/tok', 4, 6))
expect(url.origin + url.pathname).toBe('https://api.getbring.com/rest/bringrecipes/deeplink')
expect(Object.fromEntries(url.searchParams)).toEqual({ url: 'https://app.example/r/tok', source: 'web', baseQuantity: '4', requestedQuantity: '6' })
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.

- [ ] **Step 3: Implement** the functions in the files listed.

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Clean up and checkpoint** — delete the test; `npm run check` → `0 errors`.

---

### Task 9: Import action and `/recipes/new`

**Files:**
- Create: `src/actions/index.ts`, `src/actions/recipe.ts`, `src/lib/extract/share.ts`, `src/components/islands/ImportForm.tsx`, `src/pages/recipes/new.astro`
- Test: `tests/tmp/share.test.ts`

**Interfaces:**
- Consumes: `extractRecipe`, `ExtractError`, `extractErrorMessage` (Task 7), `requireUser` (Task 4), RPCs `consume_import_quota`, `import_quota_remaining` (Task 3).
- Produces:
  - `export const server = { recipe: { importFromUrl, setVisibility, remove }, friends: { … } }` in `src/actions/index.ts` (friends added in Task 13; `setVisibility` and `remove` in Task 11).
  - `recipe.importFromUrl`: input `z.object({ url: z.string().trim().min(1).max(2048) })`, output `{ id: string }`; failures as `ActionError({ code: 'BAD_REQUEST', message: <ExtractErrorCode> })`, missing user as `UNAUTHORIZED`.
  - `extractUrlFromText(text: string | null | undefined): string`
  - `ImportForm` props: `{ initialUrl: string; remaining: number }`

- [ ] **Step 1: Write the failing test**

```ts
expect(extractUrlFromText('Look https://example.com/pasta yum')).toBe('https://example.com/pasta')
expect(extractUrlFromText('https://a.ch/x?y=1')).toBe('https://a.ch/x?y=1')
expect(extractUrlFromText('no link here')).toBe('')
expect(extractUrlFromText(null)).toBe('')
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.

- [ ] **Step 3: Implement `extractUrlFromText`** (first `https?://\S+` match).

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Implement `recipe.importFromUrl`** — `requireUser`; `extractRecipe(url, async () => { const { error } = await supabase.rpc('consume_import_quota'); if (error) throw new ExtractError(error.message.includes('QUOTA_EXCEEDED') ? 'QUOTA_EXCEEDED' : 'AI_FAILED') })`; insert with `owner_id = user.id`, `visibility = 'private'`; return `{ id }`. `ExtractError` → `BAD_REQUEST` with the code as message; anything else → `BAD_REQUEST` `AI_FAILED` (log the error server-side without content).

- [ ] **Step 6: Implement `/recipes/new`** — `AppLayout` with `active="new"`, heading "Rezept importiere", text "Füeg en Link vo ere Rezept-Websiite, YouTube oder TikTok ii.", remaining from `import_quota_remaining`, `initialUrl = searchParams.get('url') || extractUrlFromText(searchParams.get('text'))`. Render `<ImportForm client:load … />`.
  - `ImportForm`: a `<form>` with label "Link", `type="url"`, `inputmode="url"`, `required`, `autofocus`; button "Importiere"; quota line "Hüt no {n} vo 10 Importe". On submit: `preventDefault`, guard against a running request, set `aria-busy`, disable the button, show "Lade Quälle…" and after 3 s "Analysiere Rezept…" (`role="status"`). Call `actions.recipe.importFromUrl({ url })`. Success → `location.assign('/recipes/' + id + '?notice=imported')`. `UNAUTHORIZED` → `location.assign('/login?redirect=/recipes/new')`. Other errors → show `extractErrorMessage(code)` in a `Notice` with `role="alert"`, keep the URL, re-enable. `remaining === 0` → button disabled and the quota message as notice.

- [ ] **Step 7: Verify in the browser** — signed in: import a website recipe → lands on `/recipes/<id>?notice=imported` (page from Task 11; until then check the row in Supabase Studio, `visibility = private`). Invalid URL → message `INVALID_URL`. `/recipes/new?text=Look%20https%3A%2F%2Fexample.com%2Fpasta` → field prefilled with `https://example.com/pasta`. **Verify double submit:** throttle the network in devtools, tap "Importiere" twice quickly → one request in the network panel and the quota line drops by one only.

- [ ] **Step 8: Clean up and checkpoint** — delete the test; `npm run check` → `0 errors`; measure the island: build, then `gzip -c` the island chunk(s) in `.vercel/output/static/_astro/` → ≤ 15 KB total for this page.

---

### Task 10: Library `/recipes`

**Files:**
- Create: `src/lib/recipe/library.ts`, `src/components/recipe/RecipeCard.astro`, `src/components/recipe/FilterBar.astro`, `src/pages/recipes/index.astro`
- Test: `tests/tmp/library.test.ts`

**Interfaces:**
- Consumes: `locals.supabase`, `locals.user`, RPC `visible_tags`, `formatMinutes`, `Chip`, `EmptyState`, `Card`.
- Produces:
  - `type LibraryScope = 'all' | 'mine' | 'friends' | 'public'`
  - `type LibraryFilters = { scope: LibraryScope; q: string; time: 15 | 30 | 60 | null; tag: string | null; page: number }`
  - `parseLibraryFilters(params: URLSearchParams): LibraryFilters`
  - `libraryHref(filters: LibraryFilters, patch: Partial<LibraryFilters>): string` (omits defaults; any patch other than `page` resets `page` to 1)
  - `escapeLike(value: string): string`
  - `type RecipeCardData = { id: string; title: string; image_url: string | null; total_time: number | null; visibility: 'private' | 'friends' | 'public'; owner_name: string | null; is_own: boolean }`
  - `fetchLibrary(supabase: SupabaseClient<Database>, userId: string, filters: LibraryFilters): Promise<{ recipes: RecipeCardData[]; hasMore: boolean }>`

- [ ] **Step 1: Write the failing tests**

```ts
expect(parseLibraryFilters(new URLSearchParams(''))).toEqual({ scope: 'all', q: '', time: null, tag: null, page: 1 })
expect(parseLibraryFilters(new URLSearchParams('scope=mine&time=30&q=%20pasta%20&tag=vegi&page=2'))).toEqual({ scope: 'mine', q: 'pasta', time: 30, tag: 'vegi', page: 2 })
expect(parseLibraryFilters(new URLSearchParams('scope=evil&time=45&page=-3'))).toEqual({ scope: 'all', q: '', time: null, tag: null, page: 1 })
const f = parseLibraryFilters(new URLSearchParams('scope=mine&page=3'))
expect(libraryHref(f, { time: 30 })).toBe('/recipes?scope=mine&time=30')
expect(libraryHref(f, { page: 4 })).toBe('/recipes?scope=mine&page=4')
expect(libraryHref(f, { scope: 'all' })).toBe('/recipes')
expect(escapeLike('50%_a\\b')).toBe('50\\%\\_a\\\\b')
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.

- [ ] **Step 3: Implement** parsing, href building and `escapeLike`.

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Implement `fetchLibrary`** — `select('id,title,image_url,total_time,visibility,owner_id,profiles(display_name)')`, `order('created_at', { ascending: false })`, `range((page-1)*24, page*24)` (25 rows → `hasMore`). Scope: `mine` → `eq('owner_id', userId)`; `friends` → accepted friend ids from `friendships`, then `in('owner_id', ids)` (empty ids → empty result without query); `public` → `eq('visibility','public')`; `all` → no filter (RLS decides). `q` → `ilike('search_text', '%' + escapeLike(q.toLowerCase()) + '%')`. `time` → `lte('total_time', time)`. `tag` → `contains('tags', [tag])`.

- [ ] **Step 6: Implement the page** — `AppLayout active="recipes"`, heading "Rezept". `FilterBar` is a `<form method="get" action="/recipes" role="search">` with hidden `scope`, `time`, `tag`, the search field (label "Sueche", placeholder "Rezept, Zuetat oder Stichwort") and a submit button "Sueche"; below it chip rows built with `libraryHref`: scopes `Alli` · `Mini` · `Vo Fründe` · `Öffentlich`; times `≤ 15 min` · `≤ 30 min` · `≤ 60 min` (selected chip links to `time: null`); tags from `visible_tags`. Grid of `RecipeCard` (image `aspect-ratio: 4/3`, `loading="lazy"`, `referrerpolicy="no-referrer"`, fallback `/placeholder-recipe.svg`, title, time, a visibility badge "Privat"/"Fründe"/"Öffentlich" on own recipes, "vo {owner_name}" on others). `hasMore` → link "Meh lade" to `libraryHref(f, { page: page + 1 })`.
  - Empty, no filters active: `EmptyState` title "No kei Rezept", text "Importier dis erschte Rezept us eme Link.", action "Erschts Rezept importiere" → `/recipes/new`.
  - Empty with filters: title "Nüt gfunde", text "Probier en anderi Suechi.", action "Filter zrüggsetze" → `/recipes`.

- [ ] **Step 7: Verify** — with recipes from two users (own private, friend's friends-only, stranger's public): each scope shows the right set; search `zucchini` finds the ingredient; search `50%_` shows "Nüt gfunde" without a server error; reload keeps filters; DevTools network shows no own JS on `/recipes`.

- [ ] **Step 8: Clean up and checkpoint** — delete the test; `npm run check` → `0 errors`.

---

### Task 11: Recipe detail and owner actions

**Files:**
- Create: `src/components/recipe/RecipeView.astro`, `src/components/islands/ServingsAndBring.tsx`, `src/pages/recipes/[id].astro`
- Modify: `src/actions/recipe.ts` (add `setVisibility`, `remove`), `src/pages/recipes/index.astro` (handle delete result)

**Interfaces:**
- Consumes: `formatIngredient`, `formatMinutes`, `scaleAmount`, `buildRecipeJsonLd` (Task 8), `Dialog`, `Button`, `noticeFor`.
- Produces:
  - `RecipeView` props: `{ recipe: Tables<'recipes'>; ownerName: string | null; isOwner: boolean; bringAction: string }`; reused by `/r/[token]` (Task 12) with `isOwner: false`.
  - `ServingsAndBring` props: `{ baseServings: number; ingredients: Ingredient[]; bringAction: string }` — renders the servings stepper (− / value / +, `aria-live="polite"`, range 1–99), the scaled ingredient list, and the Bring! form (`method="post"`, `action={bringAction}`, `target="_blank"`, hidden input `servings`, button "Zu Bring! hinzuefüege" with the cart icon, sticky at the bottom below 768 px).
  - `recipe.setVisibility`: `accept: 'form'`, input `{ id: z.string().uuid(), visibility: z.enum(['private','friends','public']) }`, output `{ visibility }`.
  - `recipe.remove`: `accept: 'form'`, input `{ id: z.string().uuid() }`, output `{ deleted: true }`. Both use `requireUser` and rely on RLS (0 affected rows → `NOT_FOUND`).

- [ ] **Step 1: Implement the actions.**

- [ ] **Step 2: Implement `RecipeView`** — hero `<img>` with `aspect-ratio: 16/9`, `fetchpriority="high"`, `referrerpolicy="no-referrer"`, fallback placeholder; title (`h1`), description, meta row (time via `formatMinutes(total_time)`, "{servings} Portione", difficulty "Eifach"/"Mittel"/"Aaspruchsvoll", source link "Original aaluege" with `rel="noopener noreferrer"`), `<ServingsAndBring client:visible …>`, steps as `<ol>`. Owner section: visibility form (`action={actions.recipe.setVisibility}`, `<select>` with `Privat`/`Fründe`/`Öffentlich`, button "Speichere"), delete button opening `Dialog` "Rezept lösche?" with text "Das chasch nöd rückgängig mache." and a form `action={'/recipes' + actions.recipe.remove}` with button "Lösche" (`variant="danger"`) and "Abbräche".

- [ ] **Step 3: Implement `/recipes/[id]`** — load with `locals.supabase.from('recipes').select('*, profiles(display_name)').eq('id', id).maybeSingle()`; invalid uuid or no row → 404. Public recipe → JSON-LD in the `head` slot. `notice` from `?notice=` and from `Astro.getActionResult(actions.recipe.setVisibility)` ("Sichtbarkeit gspeicheret."; add key `visibility-saved` to `noticeFor`). `bringAction = /recipes/${id}/bring`.

- [ ] **Step 4: Handle delete on `/recipes`** — when `Astro.getActionResult(actions.recipe.remove)` is successful → `Astro.redirect('/recipes?notice=deleted')`.

- [ ] **Step 5: Verify** — as owner: change visibility → notice and new value after reload; delete → dialog, confirm → `/recipes` with "Rezept glöscht."; Escape closes the dialog and returns focus. As stranger on a private recipe → 404. Servings 4 → 8 doubles `200 g Mehl` to `400 g Mehl`; with JS disabled the page shows base amounts and the Bring! form still submits. Island JS ≤ 15 KB gzip.

- [ ] **Step 6: Checkpoint** — `npm run check` → `0 errors`.

---

### Task 12: Bring! endpoint and `/r/[token]`

**Files:**
- Create: `src/pages/recipes/[id]/bring.ts`, `src/pages/r/[token].astro`

**Interfaces:**
- Consumes: `parseServings`, `bringDeeplink`, `buildRecipeJsonLd` (Task 8), `RecipeView` (Task 11), RPCs `create_bring_link`, `get_recipe_by_bring_token`.
- Produces: `POST /recipes/[id]/bring` (form field `servings`) → `303` to the Bring! deeplink, `404` when unreadable; `GET /r/[token]`.

- [ ] **Step 1: Implement `POST /recipes/[id]/bring`** — read `id,servings,visibility` through RLS (`404` if missing). `requested = parseServings(form.get('servings'), servings)`. Public → `recipeUrl = ${origin}/recipes/${id}`; else `rpc('create_bring_link', { recipe: id })` (error → `404`) → `${origin}/r/${token}`. Respond `303` with `Location: bringDeeplink(recipeUrl, servings, requested)`.

- [ ] **Step 2: Implement `/r/[token]`** — invalid uuid or empty RPC result → 404. Set headers `X-Robots-Tag: noindex` and `Cache-Control: private, no-store`. Render `AppLayout` with `user` from locals, JSON-LD in `head`, `RecipeView` with `isOwner: false` and `bringAction = /recipes/${id}/bring`.

- [ ] **Step 3: Verify** — private recipe: submit the Bring! form with servings 6 (DevTools: preserve log) → `303` to `…/deeplink?url=http%3A%2F%2Flocalhost%3A4321%2Fr%2F<token>&source=web&baseQuantity=4&requestedQuantity=6`. Open `/r/<token>` in a private window → recipe and JSON-LD visible, response headers as specified. Expire the link in Studio (`expires_at` in the past) → 404. Public recipe → deeplink `url` is `/recipes/<id>` and no `bring_links` row is created. Recipe of a stranger (private) → `POST` returns 404.

- [ ] **Step 4: Checkpoint** — `npm run check` → `0 errors`.

---

### Task 13: Friends

**Files:**
- Create: `src/actions/friends.ts`, `src/lib/friends.ts`, `src/pages/friends.astro`
- Modify: `src/actions/index.ts`, `src/lib/notices.ts`
- Test: `tests/tmp/friends.test.ts`

**Interfaces:**
- Consumes: `requireUser`, RPC `find_user_by_email`, `AppLayout`, `Field`, `Button`, `Dialog`, `EmptyState`.
- Produces:
  - `type FriendEntry = { friendshipId: string; userId: string; displayName: string; avatarUrl: string | null }`
  - `groupFriendships(rows: { id: string; requester_id: string; addressee_id: string; status: 'pending' | 'accepted'; requester: ProfileLite; addressee: ProfileLite }[], userId: string): { incoming: FriendEntry[]; outgoing: FriendEntry[]; friends: FriendEntry[] }` (sorted by `displayName`, `de-CH` collation)
  - `fetchFriendships(supabase, userId): Promise<ReturnType<typeof groupFriendships>>` (embeds both profiles via the two FKs)
  - actions (`accept: 'form'`): `friends.request({ email })` → `{ result: 'sent' }`; `friends.accept({ id })`; `friends.remove({ id })` (used for decline, withdraw and remove). Errors as `ActionError` with message keys `not-found`, `self`, `exists`.

- [ ] **Step 1: Write the failing test** for `groupFriendships` with one incoming pending, one outgoing pending and two accepted rows (one where the user is requester, one where addressee) → each list contains the counterpart's profile, friends sorted `Ärni` before `Zoe`.

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.

- [ ] **Step 3: Implement `groupFriendships`.**

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Implement the actions** — `request`: lower-case and trim the email; own email (`user.email`) → `self`; `find_user_by_email` null → `not-found`; insert; unique violation (`23505`) → `exists`. `accept`: update `status='accepted'` where `id` (RLS limits to addressee). `remove`: delete where `id`.

- [ ] **Step 6: Implement `/friends`** — `AppLayout active="friends"`, heading "Fründe". Request form: `Field` "E-Mail vo dim Fründ", button "Aafrag schicke". Result notices: `sent` → "Aafrag gschickt."; `not-found` → "Kei Benutzer mit dere E-Mail gfunde."; `self` → "Du chasch dich nöd sälber hinzuefüege."; `exists` → "Ihr sind scho verbunde oder e Aafrag isch offe." Sections "Offeni Aafrage" (buttons "Aanäh" / "Ablehne"), "Gschickt" (button "Zruggzieh"), "Dini Fründe" (button "Entferne" with `Dialog` "Fründ entferne?"). Empty friends list: `EmptyState` title "No kei Fründe", text "Schick en Aafrag per E-Mail. Fründe gsehnd dini Rezept mit de Sichtbarkeit «Fründe»." Avatars as initials when `avatarUrl` is null.

- [ ] **Step 7: Verify** with two browser profiles (two magic-link users): request → appears as incoming/outgoing; accept → both in "Dini Fründe", friend sees the other's `friends` recipe in `/recipes?scope=friends`; remove → recipe no longer visible; repeat the flow with JavaScript disabled.

- [ ] **Step 8: Clean up and checkpoint** — delete the test; `npm run check` → `0 errors`.

---

### Task 14: Landing, 404, manifest, docs and production setup

**Files:**
- Create: `src/pages/404.astro`
- Modify: `src/pages/index.astro`, `public/manifest.json`, `README.md`, `openspec/project.md`, `openspec/changes/refactor-astro-rebuild/tasks.md`

**Interfaces:**
- Consumes: `AppLayout`, `Button`.

- [ ] **Step 1: `/`** — signed in → `302 /recipes`. Otherwise: heading "Rezept vom Link direkt uf d Iikaufslischte", three short steps (Link iifüege · Rezept wird erkännt · Zuetate zu Bring! schicke), button "Jetzt aamälde" → `/login`. No images above the fold except the app icon.

- [ ] **Step 2: `404.astro`** — heading "Siite nöd gfunde", link "Zu de Rezept" (`/recipes`).

- [ ] **Step 3: `manifest.json`** — `name` "RecipeToBring", `short_name` "Rezept", `lang` "de-CH", `start_url` "/", `display` "standalone", `background_color`/`theme_color` = surface/accent tokens (light), existing icons, plus `"share_target": { "action": "/recipes/new", "method": "GET", "params": { "title": "title", "text": "text", "url": "url" } }`.

- [ ] **Step 4: README and project.md** — README: what the app does, stack, prerequisites (Node ≥ 22.23.4, Docker), local setup (`npm install`, `npx supabase start`, `.env` from `npx supabase status`, `npm run dev`), production setup steps 1–5 from the design (Supabase project, `npx supabase link`, `npx supabase db push`, redirect allowlist incl. preview wildcard, Google provider, magic-link template with `{{ .RedirectTo }}`, Vercel env vars), scripts. `openspec/project.md`: purpose, stack, conventions from Global Constraints.

- [ ] **Step 5: Owner production setup** (owner runs, builder guides): create Supabase project, link, push migrations, configure auth, set Vercel env vars, deploy.

- [ ] **Step 6: Checkpoint** — `npm run check && npm run build` → `0 errors`, build ok.

---

### Task 15: Final verification

**Files:**
- Modify: `openspec/changes/refactor-astro-rebuild/tasks.md` (tick finished items)

- [ ] **Step 1: Static checks** — `npm run check && npm run build` → `0 errors`; `grep -rn "service_role\|SERVICE_ROLE" src` → no hits; `ls tests/tmp` → empty or missing; `grep -rln "react\|framer\|radix" package.json` → no hits.

- [ ] **Step 2: JavaScript budget** — after build, list JS loaded per page in DevTools (Network, JS filter, disable cache): `/`, `/login`, `/recipes`, `/friends`, `/r/<token>` without islands → 0 own JS; `/recipes/new`, `/recipes/<id>` → ≤ 15 KB gzip in total.

- [ ] **Step 3: Lighthouse** — `npx lighthouse http://localhost:4321/recipes/<public-id> --form-factor=mobile --only-categories=performance,accessibility` against `npm run preview` → Performance ≥ 95, Accessibility 100.

- [ ] **Step 4: Browser smoke test** at 375 px and 1280 px, light and dark, keyboard only: login (magic link), import, library filters, detail, servings, visibility, delete, friends flow, `/r/<token>` logged out, 404.

- [ ] **Step 5: Production** — Google login, magic link from the real mailer, install to the home screen (iOS and Android), share a link from the browser into the app (Android), Bring! import of a private recipe with 6 of 4 servings lands in the Bring! app with scaled amounts.

- [ ] **Step 6: Report** — list what changed and the build status to the owner; tick `tasks.md`; no commit.
