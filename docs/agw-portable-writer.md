# AGW portable writer

Anime Gateway snapshot sync and public-layer publish run **outside** Cloudflare Workers (GitHub Actions or `pnpm agw:sync`). The Worker only serves R2 objects (manifest, indexes, chunks, images) and reverse APIs.

## Site repository (Starter)

1. Copy `starter/.github/workflows/agw-sync.yml` and `starter/scripts/agw-sync.mjs`.
2. Set secrets: `BANGUMI_ACCESS_TOKEN`, `MAL_CLIENT_ID` (if MAL), `AGW_R2_ACCESS_KEY_ID`, `AGW_R2_SECRET_ACCESS_KEY`.
3. Set vars: `AGW_R2_BUCKET`, `CLOUDFLARE_ACCOUNT_ID` (or `AGW_R2_S3_ENDPOINT`).
4. Schedule: `0 20 * * *` UTC. Use **workflow_dispatch** for first full sync.

`agw:sync` runs `generate-anime-gateway-manifest.ts` then the writer — **no** Astro production build.

## Manifest cold start (historical)

Worker cron sync used an ~18 subrequest budget per invocation. Large Bangumi libraries could leave `meta/sync/cursor.json` set while `public/bgm/.../manifest.json` was never published. The portable writer drains the cursor in one job with a high budget and publishes the public layer after snapshots complete.

## R2 layout

Unchanged: snapshots under `bgm/` / `mal/`, public layer under `public/bgm/{userId}/`, sync cursor at `meta/sync/cursor.json`, writer lock at `meta/sync/lock.json`.