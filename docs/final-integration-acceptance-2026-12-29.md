# Final integration acceptance — 2026-12-29

**Baseline:** `origin/dev` @ `1548e059` (post-merge HEAD may advance with acceptance PRs).

## #92 supplement (closed — verification only)

| Check | Method | Result |
|-------|--------|--------|
| CMS optional full build | Worktree `Firefly-wt-final-92-no-pages` @ `1548e059`, `.pages.yml` removed, `pnpm build` | **PASS** |
| Joint preview HTML | `pnpm build:joint-preview` | **PASS** (existing script) |
| Joint taxonomy + Swup | `pnpm test:joint-browser` | **PASS**（Chromium + Playwright WebKit；4 passed, 2 skipped） |
| CMS full build w/o `.pages.yml` | Worktree `Firefly-wt-final-92-no-pages` | **PASS** |
| Pages CMS OAuth | — | **Skipped** (Owner optional) |

## #93 final

| Check | Method |
|-------|--------|
| Chromium + WebKit (simulated) | `pnpm test:browser` → `FinalIntegration93.spec.ts`, `AuditRegression.spec.ts`, … |
| Desktop + mobile viewports | Playwright projects: desktop/mobile × chrome/webkit |
| Physical iPhone/iPad Safari | **Not claimed** — WebKit project is engine simulation only |

## #95 final

| Check | Method |
|-------|--------|
| Disabled pages (MAL) | Playwright `OptionalFeaturesIsolation95.spec.ts` + `stage-optional-pages.test.ts` |
| Fetch retry ≤1 | `network-fetch.test.ts`, `ghc-fetch.test.ts` + browser route intercept |
| MAL prod config | Unchanged (`config/site.yaml` `mal: false`) |

## #93 / #95 (2026-12-29 run)

- `pnpm test:browser` — **56 passed** across desktop/mobile Chromium + Playwright WebKit (`FinalIntegration93`, `OptionalFeaturesIsolation95`, existing feature specs). **Not** physical iPhone/iPad Safari.
- Default `test:browser` runs `pnpm build` first so `dist/` reflects `stage-optional-pages` (MAL 404). Use `BROWSER_SKIP_BUILD=1` only after a fresh production build.
- Vitest: `network-fetch.test.ts`, `ghc-fetch.test.ts`, `stage-optional-pages.test.ts` — retry ≤1 and MAL-off staging.

## Commands

```bash
pnpm test
pnpm verify:no-pages-yml
pnpm build                                    # before BROWSER_SKIP_BUILD=1
pnpm test:joint-browser                       # JOINT_SKIP_BUILD=1 after build:joint-preview
pnpm test:browser                             # includes production build unless BROWSER_SKIP_BUILD=1
```