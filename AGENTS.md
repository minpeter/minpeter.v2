# AGENTS.md

## Dev server

- `pnpm dev` uses portless: `portless minpeter next dev`
- Origin is typically `https://minpeter.localhost` (or whatever portless prints). Read the next dev banner for the actual URL/port.
- LAN / custom hosts: set `ALLOWED_DEV_ORIGINS` (comma-separated hostnames, no scheme/port), e.g. `ALLOWED_DEV_ORIGINS=10.10.10.10`. Defaults already include `127.0.0.1`, `minpeter.localhost`, `*.localhost`.
- **React Grab** (hover UI → ⌘C/Ctrl+C → paste into agent): `instrumentation-client.ts` under `next dev` only. Console: `[react-grab] ready …`.

## next-dev-loop / MCP

- Requires Next 16.3+ Turbopack (this repo uses `turbopack` in `next.config.mts`).
- With `next dev` running, MCP is at `/_next/mcp` on the dev origin.
- Set `NEXT_MCP_URL` to that origin if the agent tool needs it.
- Prefer agent-browser ≥ 0.35.1 for DOM verification.

## Runtime verification checklist

- Home / locale: `/`, `/en`, `/ja` (`data-testid="home-page"`)
- Blog list + search: `#blog-search` / `[data-testid=blog-search]` (debounce ~500ms)
- Home recent posts: `[data-testid=home-recent-posts]` (rows are `home-post-link`, not `blog-post-link`)
- Blog post: soft-nav from list; avoid external_url posts for in-app checks
- Header / locale: `[data-testid=site-header]`, `[data-testid=language-selector]`; theme toggle `[data-theme-toggle]` (footer)
- Showcase: prefer title/description, not canvas pixels
- Products: `[data-testid=products-page]`, detail `[data-testid=product-detail]`; turntable `[data-testid=product-spin]` exposes `data-frame` (horizontal pointer movement over it turns it; entering does not). Catalog: `shared/products.ts`; spin frames must live under `public/assets/` (other public paths get locale-rewritten by `proxy.ts`).
- Lint/format: `pnpm check:lint` / `pnpm fmt` (Ultracite → Biome; no oxlint/oxfmt)
- Typecheck: `pnpm check` · Tests: `pnpm test` · Build: `pnpm build` · Audit: `pnpm audit --prod`

## Design system

- The committed look is the design: neutral gray palette, flat text links with only a hover wash, no cards, shadows or accent colour. Treat uncommitted style experiments in the tree as experiments, not as the baseline.
- Tokens live in `app/styles/base.css` (`:root`): type scale `--text-caption|meta|ui|heading`, text inks `--ink|--ink-body|--ink-muted`, rules `--line|--line-strong`, width `--measure` (32rem). Shell, home, list and showcase styles pick from these; do not mint new `font-size` or `foreground / α` values there.
- Shell: index-style pages (home, `/blog`, `/show` and its details, `/resume`, not-found) are `<section class="site-page">` + `SiteNav` (`components/site-nav.tsx`: logo link, page `tools`, language) + optional `SiteIntro`. Loaders use `SiteNavSkeleton` / `SiteIntroSkeleton`. Styles: `app/styles/shell.css`. On detail pages the logo links one level up.
- Blog posts keep their own chrome on purpose: `components/header.tsx`, `app/[locale]/blog/[...slug]/post-toc.tsx`, `app/[locale]/blog/[...slug]/post-footer.tsx` (published and modified dates are both shown deliberately) and `app/styles/blog-post.css`. The store (`/products`) also keeps its own header.
- Post rows: `components/post-row.tsx` (`.post-row`) is shared by `/blog` and the home page's recent posts; only the home page shows the one-line description.
- `--font-sans` (the default under `<main>`) is the serif stack; pages opt into the UI sans via `.site-page` / `--font-body`. The poem page and parts of the post page rely on the serif default.
- Theme follows the OS until the visitor uses the footer toggle (`shared/theme-init.ts`). `THEME_BOOTSTRAP_SCRIPT` is rendered inline in `<head>` (`app/root-document.tsx`) so the class is set before first paint. It is the only inline `<script>` authored directly in `RootDocument`; analytics integrations manage their own scripts. React logs a dev error if it has to create this inline script on the client, such as when the `[locale]` root layout remounts. Keep language switching a full document navigation and do not add cross-locale `<Link>`s.
- Dates: one format everywhere, `formatDateLong` (`25. 09. 28.`).
- Interactive UI primitives: built on `@ui-sdk/core` and `@ui-sdk/react` (import from component entries like `@ui-sdk/react/menu`, `@ui-sdk/react/tabs`, `@ui-sdk/react/dialog`, `@ui-sdk/react/radio`, `@ui-sdk/react/input`, `@ui-sdk/react/carousel`; declare `@layer ui-sdk;` above `@import "tailwindcss"` in `app/globals.css`). Blog MDX components live in `components/mdx/` with self-owned prose/Shiki styles in `app/styles/blog-prose.css` (no `fumadocs-ui`). Read `node_modules/@ui-sdk/core/skills/ui-sdk/SKILL.md` and `node_modules/@ui-sdk/react/docs/llms.txt` before building new interactive controls.

## Cache Components

- `cacheComponents: true` and `partialPrefetching: true` in `next.config.mts` (stable top-level).
- Prefer no `instant = false`; interactive islands are client components under Suspense.
- Blog list: server shell renders post list; client `BlogList` only owns search (`?q=`).
- Content `"use cache"`: `getCachedPostsForLocale` in `shared/source.ts`, i18n messages (`shared/i18n/messages-cache.ts`), RSS/OG with `cacheLife`. **Never** put full MDX post trees in `"use cache"` (Flight stream corruption in dev).
- Per-link prefetch (`prefetch={true}`): reserved for `home → /blog` (cached blog index) and small, fixed-count links to statically prerendered routes (`ensureStatic = "navigation"`): home recent posts (3), post prev/next (2), and products grid (small, fixed catalog). Default links already warm the App Shell under Partial Prefetching — do not spray `prefetch={true}` on unbounded lists like `/blog`.
- OG routes use `"use cache"` + `cacheLife("days")` instead of `revalidate`/`dynamic`.

## Instant soft-nav e2e (`@next/playwright`)

- Rig: `instant-nav.rig.md`
- Measure only production builds with `EXPOSE_TESTING_API=1` (sets `experimental.exposeTestingApiInProductionBuild`).
- Run: `pnpm test:e2e:instant` (build + playwright) or `pnpm build` with the env var then `pnpm test:e2e`.
- Specs: `e2e/soft-nav.instant.spec.ts` (home→blog, blog→post, show→detail, home→recent post, products→detail).

## Next experimental flags (`next.config.mts`)

Keep under `experimental` until they gain a stable top-level rename (Next 16.5 types still list these as experimental-only):

- `experimental.globalNotFound`
- `experimental.optimizePackageImports` (`lucide-react`, `@radix-ui/react-icons`, `react-icons`)
- Note on `experimental.useTypeScriptCli`: enabled by default in Next 16.5, so it is no longer set in `next.config.mts`. Next 16.5 also prunes stale `.next/dev/types` natively in `next build` and `next typegen`, while `scripts/prune-stale-dev-types.mjs` remains hooked before `pnpm build`, `check:types`, `build:analyze`, and `test:e2e*` to guard bare `tsc` runs (unless `.next/dev/lock` names a live dev server).

## i18n: Server Components vs Route Handlers

- **Server Components / `generateMetadata` under `[locale]`**: prefer request locale from next-intl (root-params), not params override:

  ```ts
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  ```
- **Keep explicit `{ locale }`** for opengraph-image / twitter-image routes and true Route Handlers (rss, og handlers) where root-params may be unreliable.
- **Route Handlers / Server Actions**: `next/root-params` does **not** work. Pass locale explicitly:

  ```ts
  // Route Handlers / Server Actions: next/root-params does NOT work.
  // Pass locale explicitly:
  const t = await getTranslations({ locale });
  // getRequestConfig receives { locale } override when provided
  // (shared/i18n/request.ts resolveLocale(explicit)).
  ```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
