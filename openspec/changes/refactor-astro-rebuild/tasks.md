## 1. Foundation
- [x] 1.1 Remove Next.js app, unused components, Valentine page, service worker, PWA session sync, obsolete docs and dependencies
- [x] 1.2 Scaffold Astro 7 with `@astrojs/vercel`, `@astrojs/preact`, Tailwind 4, TypeScript strict
- [x] 1.3 Add `astro:env` schema for all environment variables
- [x] 1.4 Create design tokens, global styles and base `.astro` components (Button, Chip, Card, Field, Notice, Dialog, EmptyState)
- [x] 1.5 Create `AppLayout` with skip link, TopBar and TabBar

## 2. Supabase
- [x] 2.1 Init Supabase CLI config and write `0001_init.sql` (enums, tables, triggers, functions, RLS)
- [x] 2.2 Verify RLS with SQL as anon, owner, friend and stranger on the local stack
- [x] 2.3 Generate `database.types.ts`
- [x] 2.4 Add server client factory and middleware (`locals.supabase`, `locals.user`, protected routes, safe redirect)

## 3. Auth
- [x] 3.1 Build `/login` with Google and magic link forms, success and error states
- [x] 3.2 Build `/auth/callback`, `/auth/confirm` and `/auth/logout`

## 4. Import
- [x] 4.1 Port extraction to `src/lib/extract/` with error codes and without debug logging
- [x] 4.2 Implement `safeFetch` (protocol, DNS/IP checks, redirects, timeout, size limit)
- [x] 4.3 Implement `POST /api/recipes/import` with quota function and direct private save
- [x] 4.4 Build `/recipes/new` with `ImportForm` island, progress, error mapping, quota display and share prefill

## 5. Library and detail
- [x] 5.1 Implement search support in the schema and the `/recipes` query
- [x] 5.2 Build `/recipes` with scope, search, time and tag filters, pagination and empty states
- [x] 5.3 Build `/recipes/[id]` with meta, ingredients, steps and owner actions (visibility, delete dialog)
- [x] 5.4 Build `POST /recipes/[id]/bring` with `create_bring_link` and 303 to the Bring! deeplink
- [x] 5.5 Build `ServingsAndBring` island (scaling, hidden servings field in the Bring! form)
- [x] 5.6 Build `/r/[token]` with JSON-LD, `noindex`, `no-store` and expiry check

## 6. Friends
- [x] 6.1 Implement friends actions (request, accept, decline/withdraw/remove)
- [x] 6.2 Build `/friends` with forms and lists

## 7. Landing, PWA, docs
- [x] 7.1 Build `/` landing and 404 page
- [x] 7.2 Update `manifest.json` (name, colors, share target)
- [x] 7.3 Rewrite `README.md` with setup steps (Supabase, Google OAuth, email template, Vercel) and fill `openspec/project.md`

## 8. Verification
- [x] 8.1 `astro check` and `astro build` without errors
- [x] 8.2 Temporary unit tests for `safeFetch`, scaling and JSON-LD; remove after passing
- [x] 8.3 Browser smoke test at 375 px and desktop, light and dark, keyboard only
- [ ] 8.4 Check JavaScript budget per page and Lighthouse on the detail page (budget done: 12.3 KB; Lighthouse a11y 100 on dev; performance pending on deployment)
- [ ] 8.5 Bring! end-to-end on the production deployment
