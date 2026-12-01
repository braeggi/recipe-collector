# Project Context

## Purpose
Rezepte (repository: recipe-collector) imports recipes from links (websites, YouTube, TikTok) with AI, keeps them in a personal library that can be shared with friends or publicly, and sends ingredients with scaled servings to the Bring! shopping list.

## Tech Stack
- Astro 7, server output on Vercel (`@astrojs/vercel`)
- Preact islands (only where interaction is required)
- Tailwind CSS 4 with design tokens in `src/styles/global.css`
- Supabase: Postgres with RLS, Auth (Google, magic link), `@supabase/ssr`
- OpenAI Responses API (structured output), cheerio
- TypeScript strict, Node ≥ 22.23.4

## Project Conventions

### Code Style
- Code, identifiers, docs and commit messages in English; UI copy in Standard German with Swiss spelling (ss, no ß); extracted recipe content in Swiss Standard German (ss, no ß).
- No code comments unless strictly necessary; intent through names and small functions.
- Path alias `@/*` → `src/*`.

### Architecture Patterns
- Pages render on the server; reads go through `locals.supabase` and RLS.
- Mutations through Astro Actions (`src/actions`) or small POST endpoints; forms work without JavaScript (POST/Redirect/GET with `?notice=`).
- No service-role key at runtime; privileged logic lives in `security definer` SQL functions.
- Environment variables validated with `astro:env`.
- JavaScript budget: 0 KB own JS without islands, ≤ 15 KB gzip per page with islands.

### Testing Strategy
- No permanent test files. Temporary Vitest tests in `tests/tmp/` and pgTAP tests in `supabase/tests/` are written for a change, run, and removed.
- `npm run check` and `npm run build` must pass.
- UI changes are verified in the browser at 375 px and desktop, light and dark, keyboard only.

### Git Workflow
- The owner commits and pushes; assistants do not.

## Domain Context
- Bring! reads schema.org `Recipe` JSON-LD from a public HTTPS URL. Non-public recipes are exposed to Bring! through `/r/<token>` links valid for 24 hours.
- Import quota: 10 AI calls per user per rolling 24 hours.

## Important Constraints
- Accessibility: WCAG AA contrast, tap targets ≥ 44 px, visible focus, reduced motion.
- User-supplied URLs are fetched only through `safeFetch` (public addresses, 3 redirects, 10 s, 3 MB).

## External Dependencies
- Supabase (database, auth)
- OpenAI (extraction)
- YouTube Data API (optional)
- Bring! deeplink API (`https://api.getbring.com/rest/bringrecipes/deeplink`)
