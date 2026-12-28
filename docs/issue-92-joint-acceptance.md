# Issue #92 — Joint taxonomy × i18n acceptance

## Isolated preview build (not production)

| Item | Detail |
|------|--------|
| Fixture path | `content/posts/_joint-preview/` (excluded from default `pnpm build`) |
| Enable | `pnpm build:joint-preview` sets `JOINT_LOADER_INCLUDE_JOINT_PREVIEW=1` and `JOINT_PREVIEW=1` (page size 2) |
| Production | Default build **does not** load `_joint-preview/**` |

## Verification status (2026-12-28)

| Check | Status | Notes |
|-------|--------|-------|
| Scheme C post counts (A/B/C) | **模拟通过** | `taxonomy-registry.test.ts`, `taxonomy-i18n.test.ts` |
| Paginated category HTML + canonical + hreflang | **实际通过** | `build:joint-preview` asserts `dist/ja/categories/.../2/index.html` |
| Sitemap includes category URLs | **实际通过** | Preview build sitemap |
| RSS permalink identity | **实际通过** | `feed-utils.test.ts` on `dev` |
| Unified slug `network` across locales | **未通过 / 遗留** | Preview dist may emit locale-specific slugs (`网络`, `networking`, `ネットワーク`) alongside registered `network` — needs taxonomy slug consolidation (out of this script) |
| Swup locale switch parity | **未验证** | Manual / Playwright |
| Pages CMS OAuth edit | **PENDING** | `docs/issue-92-pages-cms.md` |