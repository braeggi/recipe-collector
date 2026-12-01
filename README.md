# Rezepte (recipe-collector)

Rezepte turns a recipe link (website, YouTube, TikTok) into a structured recipe and sends its ingredients to the Bring! shopping list. Recipes can stay private, be shared with friends or be public.

## Stack

- [Astro 7](https://astro.build) with server rendering on Vercel (`@astrojs/vercel`)
- Preact islands only for import progress and servings scaling
- Tailwind CSS 4
- Supabase (Postgres, Auth, RLS) via `@supabase/ssr`
- OpenAI Responses API with structured output for extraction

## Prerequisites

- Node ≥ 22.23.4 (`nvm use` reads `.nvmrc`)
- Docker (OrbStack or Docker Desktop) for the local Supabase stack

## Local development

```bash
nvm use
npm install
npx supabase start
cp .env.example .env
```

Fill `.env`:

| Variable | Value |
|---|---|
| `PUBLIC_SUPABASE_URL` | `API_URL` from `npx supabase status` |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY` from `npx supabase status` |
| `OPENAI_API_KEY` | your OpenAI key |
| `OPENAI_MODEL` | optional, default `gpt-5.4-mini` |
| `YOUTUBE_API_KEY` | optional, improves YouTube descriptions |

```bash
npm run dev
```

The app runs on http://localhost:4321. Magic-link mails arrive in Mailpit (`MAILPIT_URL` from `npx supabase status`).

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (`.vercel/output`) |
| `npm run check` | Type and template check |
| `npm test` | Runs temporary tests in `tests/tmp/` |
| `npm run db:types` | Regenerates `src/lib/supabase/database.types.ts` from the local database |

## Database

The schema lives in `supabase/migrations/`. Every table uses row level security; the app never uses the service-role key.

- `recipes.visibility`: `private`, `friends` or `public`
- `bring_links`: short-lived tokens (24 h) so Bring! can read non-public recipes
- `recipe_imports`: daily import quota (10 per 24 h, counted per AI call)
- `friendships`: requests and accepted friendships

Reset the local database with `npx supabase db reset`.

## Production setup

1. **Supabase project**: create a project, then link and push the schema:
   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
2. **Auth → URL configuration**: set the Site URL to the production domain and add these redirect URLs:
   - `https://<domain>/**`
   - `https://*-<vercel-team>.vercel.app/**` (preview deployments)
   - `http://localhost:4321/**`
3. **Auth → Providers → Google**: enable it with the client ID and secret from Google Cloud. In Google Cloud, add the callback URL shown in the Supabase dashboard as an authorized redirect URI.
4. **Auth → Email templates → Magic link**: use the content of `supabase/templates/magic_link.html`. The link must be `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`.
5. **Vercel**: set `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, `YOUTUBE_API_KEY`), select Node 24 and deploy.

Bring! fetches recipe pages from its own servers, so the Bring! import only works on a public HTTPS deployment, not on `localhost` or protected preview deployments.

## Project structure

```
src/
  actions/          Astro Actions (recipe import, visibility, delete, friends)
  components/       .astro components and Preact islands
  layouts/          AppLayout
  lib/extract/      URL fetching (SSRF-safe), website/YouTube/TikTok readers, AI extraction
  lib/recipe/       formatting, scaling, JSON-LD, library queries
  lib/supabase/     server client and generated types
  middleware.ts     Supabase session and route protection
  pages/            routes
supabase/
  migrations/       schema, RLS and functions
  templates/        auth email templates
```
