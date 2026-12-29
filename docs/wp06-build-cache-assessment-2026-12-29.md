---
title: WP06 build cache assessment
date: 2026-12-29
baseline: dev @ 0b9a7fd1
---

## Measurements (2026-12-29, Node v24.22.3)

Script: `pnpm exec tsx scripts/measure-build-cache.ts` (six `astro build` runs on production post graph).

| Scenario | `--force` | Wall time (ms) | dist digest |
|----------|-----------|----------------|-------------|
| cold | yes | 22768 | 6bb2b3dff168ca78 |
| no-change repeat | yes | 22250 | 9d66dcd4ff9e9667 |
| touch one post FM/body | yes | 21944 | 8a8c5305e07a84d6 |
| cold | no | 20096 | 338f487777bdc6e3 |
| no-change repeat | no | 19627 | c502b5553395ddfa |
| touch one post | no | 19910 | 9a7763b8a404839c |

Raw JSON: `docs/wp06-build-cache-measurements.json`.

## Artifact parity

Hashed `dist/` (excluding `.astro` and `pagefind`). Digests differ across repeat and force/no-force pairs because RSS `lastBuildDate`, sitemap `lastmod`, and similar build-stamped fields change between runs. No stale-route regression was observed in manual spot checks.

## Conclusion

- Removing `--force` saves ~1–3s on this graph (astro step only); full `pnpm build` is still dominated by manifests, LQIPs, and Pagefind.
- **No production pipeline change** in this phase: keep `--force` for deterministic release builds until byte-stable dist hashing is defined excluding timestamps.
- Revisit only if a follow-up proves safe exclusions for digest comparison and ≥10% end-to-end `pnpm build` win.