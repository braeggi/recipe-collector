# Change: Rebuild RecipeToBring on Astro with a fresh Supabase project

## Why
The current Next.js app grew from assumptions: unused components, two animation libraries, three navigations, a hand-made PWA session sync and a schema that only exists in a remote database. Private recipes leak through a service-role read, and the friend search breaks beyond 50 users. A lean Astro rebuild with a versioned schema and strict RLS fixes security, performance and maintainability in one step.

## What Changes
- **BREAKING** Replace Next.js 15 with Astro 7 (SSR on Vercel) and Preact islands only where interaction is required.
- **BREAKING** Connect a new Supabase project. Fresh start: no data or users are migrated.
- **BREAKING** New schema as versioned migrations in `supabase/migrations/`, strict RLS, no service-role key at runtime.
- **BREAKING** New route structure (`/recipes`, `/recipes/new`, `/recipes/[id]`, `/r/[token]`, `/friends`).
- Import saves the extracted recipe directly as private; the separate preview step is removed.
- Bring! reads non-public recipes through a link that expires after 24 hours, so private recipes work with Bring! without becoming public.
- Friend search uses a database function instead of `auth.admin.listUsers()`.
- Search and filters run on the server through a plain GET form (no JavaScript required).
- New lean design system: light and dark theme, system fonts, mobile-first, WCAG AA.
- The import quota counts every AI call, not only successes. The AI no longer estimates missing amounts.
- SSRF protection, size limit and timeout for fetching recipe URLs.
- Remove: Valentine page, Aceternity/ShadCN/Radix, framer-motion, motion, `@supabase/auth-ui-react`, `@supabase/auth-helpers-nextjs`, `idb`, the custom service worker and PWA session sync, `view_count`, `favorites`, `is_public`.

## Impact
- Affected specs (all new): `auth`, `recipe-import`, `recipe-library`, `bring-export`, `friends`, `app-shell`
- Affected code: the whole repository except `public/icons`, `public/manifest.json`, the extraction logic in `lib/` (ported) and `openspec/`
- Operations: new Supabase project, Google OAuth and magic-link email template must be configured; Vercel environment variables change
