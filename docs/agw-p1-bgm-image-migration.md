# AGW P1 — Bangumi image URL migration

## Root causes (PR #134 remediation)

1. **Publish**: `publishBgmPublicCategory` did not run `rewriteLazyCdnUrls` before hashing (fixed).
2. **CDN 1101**: `cachedResponse` returned the same `Response` instance passed to `cache.put`, after the Cache API consumed its body → Cloudflare **error 1101** on first image hit; repeat requests **HIT-L1** (fixed: separate `ArrayBuffer` bodies; `cache.put` failures are non-fatal).
3. **Content addressing**: Serve-time JSON rewrite broke immutable hash/ETag (fixed: rewrite only at publish; serve returns R2 bytes verbatim).
4. **Preview isolation**: Integration Preview reads `public/bgm-integration-preview/`. Preview publisher merges sources into `public/bgm-integration-preview/image_sources.json` and `createWriteGuardedBucket` blocks writes outside `public/bgm-integration-preview/` (production meta remains read-only).

## Dry-run (read-only)

Command:

```bash
pnpm agw:dry-run-bgm-image-migration
```

Uses the same path as production publish: `mergeBgmNsfwFromCache`, `rewriteLazyCdnUrls`, content-addressed chunk/index/firstpage checks, manifest revision hash. Image stats use **separate** index vs entity existence (`meta/bgm/images/*` then `bgm/images/*` object keys) via the Cloudflare R2 list API (no per-object Wrangler GET). Index presence does **not** count as entity presence.

Example fields:

```json
{
  "upstreamHttpsImageFieldCount": 0,
  "uniqueUpstreamImageIds": 0,
  "uniqueRewrittenGatewayImageIds": 0,
  "imageIndexExistsCount": 0,
  "imageEntityExistsCount": 0,
  "imageIndexOnlyMissingEntityCount": 0,
  "imageMissingIndexCount": 0,
  "estimatedNewChunkPuts": 0,
  "estimatedReusedChunks": 0,
  "estimatedNewIndexPuts": 0,
  "estimatedNewFirstPagePuts": 0,
  "estimatedReusedFirstPages": 0,
  "estimatedManifestPuts": 0,
  "estimatedNewJsonObjects": 0,
  "estimatedReusedJsonObjects": 0
}
```

Wrangler 4.166+ has no `r2 object head`; scripts use a piped `r2 object get` probe (`scripts/lib/wrangler-r2-bucket.ts`) and do not treat auth/network/cli errors as “missing object”.

## Integration Preview isolated layer

Build (writes **only** under `public/bgm-integration-preview/`, double publish — second pass must perform **0** puts):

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

## Vercel Preview browser acceptance (optional CI-adjacent)

```bash
VERCEL_PREVIEW_BASE_URL=https://<preview-host> pnpm test:bgm-images-browser
```

Separate Playwright config (`playwright.bgm-images.config.ts`, retries 0); not wired into default `pnpm test`.

## Cache observability

- `X-Cache-L1`: Cache API `HIT` | `MISS`
- `X-Cache`: origin layer (`MISS-UPSTREAM` for a cold fill, `MISS-R2` for existing bytes, `MISS-INDEX-READONLY`, `MISS-MAP-READONLY`, …) preserved on image responses

The dry run simulates source map updates in memory. It counts entity-only objects separately and fails for IDs lacking an index, an image and a matching source after publication. An index key alone does not verify the contents of its row.
