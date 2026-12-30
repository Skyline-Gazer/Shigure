# AGW P1 — Bangumi image URL migration

## Root causes (PR #134 remediation)

1. **Publish**: `publishBgmPublicCategory` did not run `rewriteLazyCdnUrls` before hashing (fixed).
2. **CDN 1101**: `cachedResponse` returned the same `Response` instance passed to `cache.put`, after the Cache API consumed its body → Cloudflare **error 1101** on first image hit; repeat requests **HIT-L1** (fixed: separate `ArrayBuffer` bodies; `cache.put` failures are non-fatal).
3. **Content addressing**: Serve-time JSON rewrite broke immutable hash/ETag (fixed: rewrite only at publish; serve returns R2 bytes verbatim).
4. **Preview isolation**: Integration Preview now reads `public/bgm-integration-preview/` (not production `public/bgm/`).

## Dry-run (read-only, 2026-12-30)

Command:

```bash
pnpm agw:dry-run-bgm-image-migration
```

Example output:

```json
{
  "userId": "821993",
  "productionLayer": "public/bgm",
  "upstreamImageUrlFieldsSeen": 2835,
  "collectionItemsWithImageFieldChanges": 567,
  "estimatedNewChunkObjects": 6,
  "estimatedNewIndexObjects": 1,
  "estimatedNewFirstPageObjects": 1,
  "estimatedManifestWritesIfPublished": 1,
  "imageIndexOrObjectHeadHitsAmongRewrittenUrls": "run with live R2 head; reuse via meta/bgm/images + images/bgm/*"
}
```

Interpretation:

- **~567** collection rows get gateway image fields on republish (all categories).
- **6** new chunk objects (anime category, content-addressed slots) when hashes change; indexes/firstpage/manifest revision update once per publish.
- **Image bytes**: no full re-download; CDN uses existing `images/bgm/*` + `meta/bgm/images/*` when present; otherwise worker backfill (production only).

## Integration Preview isolated layer

Build (writes **only** `public/bgm-integration-preview/`, not production):

```bash
pnpm agw:preview-public-layer
pnpm deploy:integration-preview
```

Worker vars: `BGM_PUBLIC_LAYER_ROOT=public/bgm-integration-preview`, `INTEGRATION_PREVIEW=1`.

## Production migration (Owner-approved only)

1. Deploy Worker + site with publish/serve/CDN fixes.
2. Run bootstrap (authorized production write):

   ```bash
   npx tsx scripts/bootstrap-bgm-public-layer.ts
   ```

3. Verify:

   ```bash
   npx tsx scripts/verify-bgm-cdn-coverage.mjs
   ```

4. **Rollback**: copy `manifest.prev.json` over `manifest.json` (existing atomic publish pattern); prior chunk/firstpage objects remain for grace GC.

## Cache observability

- `X-Cache-L1`: Cache API `HIT` | `MISS`
- `X-Cache`: origin layer (`MISS-R2`, `MISS-INDEX-READONLY`, `MISS-MAP-READONLY`, …) preserved on image responses