# Issue #92 — Pages CMS (optional)

## Positioning (Owner · 2026-12-28)

- **Optional** lightweight Git editor via [Pages CMS](https://pagescms.org); not part of the Astro build graph.
- **`.pages.yml`** is committed for convenience; **removing it does not affect** `pnpm build` or deploy (`pnpm verify:no-pages-yml`).
- No CMS-specific compatibility layer; content architecture (Page Bundle, media paths, i18n suffixes) is defined by Shigure/Astro only.
- **OAuth live edit** is optional; **not** required to close #92.

## What landed

- Root **`config/`**, **`data/`**, wired with Zod in `src/config/*.ts`.
- **`.pages.yml`** mirrors existing paths only (`content/`, `config/`, `data/taxonomy/`).

## Verified locally

| Check | Result |
|-------|--------|
| `pnpm test` / `pnpm check` / `pnpm build` | Pass |
| `pnpm verify:no-pages-yml` | Pass (validate + astro check without `.pages.yml`) |
| Zod + missing YAML | TS defaults unchanged |

## `.pages.yml` coverage (schema-only)

| Capability | In `.pages.yml` | Shigure build |
|------------|-----------------|---------------|
| MD/MDX + Bundle | posts `subfolders`, exclude `_samples` / `_joint-preview` | Astro loader |
| Relative images | documented in file header | unchanged |
| i18n FM fields | `lang`, `translationKey` | scheme C |
| category/tags/series | post fields + taxonomy YAML | taxonomy registry |
| friends/sponsor/profile/site | data + config files | YAML loaders |
| OAuth edit + merge | — | **optional / not verified** |

## Optional follow-up

Connect GitHub in Pages CMS and run a single edit smoke test when convenient; record in an Issue #92 comment only.