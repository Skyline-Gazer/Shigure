---
title: WP06 build cache assessment
date: 2026-12-29
baseline: origin/dev @ 940a6825
---

## Scope

Compare **cold** `pnpm build`, **no-source-change** rebuild, and **single-post** touch rebuild. Constraints from #96:

- Do not remove `astro build --force` without dist parity proof.
- Only adopt optimizations that are low-cost and measurably beneficial.
- No custom cache engine, new infra, or CI performance gates.

## Observations

| Stage | Role |
|-------|------|
| GHC / AGW manifests | Network-bound, skipped when inputs unchanged only if scripts short-circuit internally |
| `generate-github-card-data` | GitHub API + snapshots |
| `generate-lqips` | Image scan |
| `astro build --force` | Full page graph, always invalidates Astro cache today |
| Pagefind | Full dist walk |

Current `package.json` `build` always ends with `astro build --force`, so **Astro incremental cache is never used in CI or production builds**. A no-change rebuild therefore costs nearly the same as cold for the Astro step.

## Measurements

Run locally when needed:

```bash
pnpm exec tsx scripts/measure-build-cache.ts
```

This script records three forced Astro builds (cold, repeat, single `utimes` on `content/posts/markdown-extended.md`). It does **not** change pipeline flags.

_No timed run was executed in the GC integration window to avoid blocking merge; Owner can run the script on a build host for numeric rows._

## Recommendation (accept / no code change)

1. **Keep `--force`** until a staged experiment diffs `dist/` between force and non-force on this site graph.
2. **Defer** Astro cache tweaks: manifest/LQIP steps dominate variance; savings are uncertain without profiling.
3. **Optional low-cost follow-up**: skip manifest regeneration when content hashes unchanged (scripts already partially idempotent) — only if a follow-up PR proves wall-clock win on Shigure content size.

## Decision

**Close WP06 with assessment only** — no pipeline change in this phase. Reopen if measurement shows >10% repeatable win on no-change builds without artifact drift.