# Integration preview acceptance — 2026-12-29

**Baseline branch:** `feat/integration-preview-phase` (from `origin/dev` @ `58ebd735`)  
**Scope:** Non-production integration prep — no new product features.

## Preview environment

| Attempt | Result |
|---------|--------|
| `wrangler deploy -c wrangler.preview.jsonc` (`shigure-integration-preview` Worker) | **Pass** after edge import fix ([#124](https://github.com/Skyline-Gazer/Shigure/issues/124)): `pnpm build:integration-preview`, `run_worker_first`, preview write guards. |
| **Public URL** | https://shigure-integration-preview.r7a.workers.dev |
| **Production** `firefly` Worker / domain | **Not used** (per Owner constraint). |

**Deploy:** `pnpm build:integration-preview && npx wrangler deploy -c wrangler.preview.jsonc`  
Preview responses include `X-Robots-Tag: noindex, nofollow` and `X-Firefly-Integration-Preview: 1`.

**Build SHA for artifacts:** commit on merge of integration PR (see § Tests).

## Automated verification

| Command | Result |
|---------|--------|
| `pnpm test` | **266** passed (incl. `comment-integration`, attachment build-time SHA) |
| `pnpm type-check` | **0 errors** (`--isolatedDeclarations`; fixed route/API annotations + schema types) |
| `pnpm check` | Run on PR CI / local before merge |
| `pnpm build` | **Pass** — Pagefind 24 pages / 7 locales |
| `pnpm test:browser` | **124 passed** — desktop + mobile Chromium, desktop + mobile WebKit (Playwright); **not** physical Safari |
| `EXPORT_SKIP_BUILD=1 pnpm test:export-browser` | Run on PR (opt-in export config) |

## Functional coverage (browser + build)

- **Pass (automated):** Swup navigation (`FinalIntegration93`), optional features / comment-off script isolation (`OptionalFeaturesIsolation95`), GHC retry/isolation, joint/taxonomy specs in default suite, Bangumi route availability with default config.
- **Pass (build artifacts):** `dist/` includes posts, categories, tags, series, archive, RSS, sitemap, search/pagefind, llms routes, localized paths.
- **Manual / staging recommended:** Mermaid/KaTeX visual, attachment SHA UI collapse, list-sort `/updated/`, llms/markdown mirrors (export preview suite), Bangumi live API against R2 (needs working Worker preview).

## Fixes in this phase

1. Deleted remote `chore/issue-92-cms-optional-taxonomy` @ `d989d3db` (no extra commits).
2. **Attachment metadata:** `listPostAttachments` computes SHA-256/size at build when YAML digest absent (`contentRoot`); `sync:attachment-digests` optional override only.
3. **Type-check:** explicit types for LLM routes, attachment route, Zod stores, `translation-maps`.
4. **Comments:** `comment-integration.test.ts` — legacy priority, group isolation, spec guestbook path, provider-off URLs.

## Remaining limits

- Cloudflare integration preview URL **live** (see § Preview environment); redeploy after merges with `build:integration-preview`.
- Physical **Safari** not exercised.
- Bangumi/GHC **runtime** needs Worker deployment or mocked acceptance.
- Personalization: see `docs/integration-preview-personalization-audit-2026-12-29.md`.

## Screenshots (local `pnpm preview` @ port 4323, build from integration branch)

| File | Viewport / theme |
|------|------------------|
| `docs/integration-preview-screenshots/home-desktop-light.png` | 1280×720, light |
| `docs/integration-preview-screenshots/home-mobile-light.png` | 390×844, light |
| `docs/integration-preview-screenshots/home-desktop-dark.png` | 1280×720, dark |

Owner visual pass: compare against production targets after Cloudflare preview URL is unblocked.

## Release readiness

**Technical:** `dev` converged fixes via PR; full build green; browser suite green.  
**Personal site go-live:** **Not ready** until Owner completes personalization audit items (profile, demo posts, `SITE_URL`, Bangumi userId, branding assets).  
**Production deploy:** **Await Owner** authorization — do not deploy `master` or production Worker.