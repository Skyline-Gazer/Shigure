# AGW P1 — Bangumi image URL migration (production)

## Root cause

Public layer publish (`publishBgmPublicCategory`) stored upstream `lain.bgm.tv` URLs in chunks/firstpages. Legacy CDN serve returned **302 redirects** to upstream when R2 objects were missing, so the browser still hit `lain.bgm.tv`.

## Fix summary

1. **Publish**: `rewriteLazyCdnUrls` before content hashing.
2. **Serve**: Rewrite images on `serveBgmPublicChunk` / `serveBgmPublicFirstPage` for historical R2 blobs.
3. **CDN**: No browser redirects; worker read-through on Integration Preview (no R2 writes); worker fetch-and-store when writes allowed.

## Production rollout (Owner-approved only)

1. **Dry-run publish** (no manifest swap): run bootstrap/publish tooling with logging only, or compare `indexHash` / `firstPageHash` before/after on a staging user prefix if available.
2. **Incremental publish**: Authorized cron or `GET /agw/internal/sync` after deploy; `refreshBgmPublicFromActiveSnapshots` republishes with rewritten URLs. Expect new chunk/firstpage hashes; unchanged cards reuse existing chunk objects via `bucket.head`.
3. **R2 writes**: New PUTs only for chunks/firstpages whose JSON changed (image URL fields). Image objects reuse existing `images/bgm/*` and `meta/bgm/images/*` — no full collection image backfill.
4. **Rollback**: Restore `manifest.prev.json` pointer (existing atomic publish rollback). Old content-addressed objects remain for GC grace.
5. **Do not** delete historical indexes/chunks until `runBgmPublicGc` elapses grace with `BGM_PUBLIC_GC_DRY_RUN=0`.

## Estimated impact (order of magnitude)

- **New JSON objects**: up to one index + up to six chunks + one firstpage per category when image URLs change (hashes change even if card payload otherwise identical).
- **Reused image objects**: all allowlisted covers already in `images/bgm/` or indexed upstream URLs.
- **Upstream**: CDN cold path uses worker fetch (not browser redirect); no extra full-collection crawl.