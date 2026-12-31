# Shigure example site

Official **exampleSite** and starter template for the [Shigure](https://github.com/Skyline-Gazer/Shigure) theme. Use it as a template for a standalone site: copy this folder (not the whole theme repo), add `themes/shigure` as a git submodule, and keep your content here.

## Features

- YAML-driven configuration for site identity, profile, and theme overrides.
- Four-locale UI & content support (`zh-CN`, `zh-TW`, `en`, `ja`) with self-hosted Noto Sans Variable Web Fonts (optional external font CDN via `fonts.cdn` in `config/theme.yaml` or `PUBLIC_FONTS_CDN_URL`; mirror `dist/_astro/*.woff2` with CORS `Access-Control-Allow-Origin: *`, `font/woff2` MIME, and `immutable` cache headers).
- Page Bundles with attachments, SEO, underlying RSS feed (`/rss.xml`), sitemap, `llms.txt`, Markdown exports, Pagefind search, code highlighting, and diagrams.
- Optional Anime Gateway (Bangumi/MAL) and GitHub Card caching on Cloudflare Workers with R2.
- Optional AGW GitHub Actions portable writer that syncs snapshots and the public layer to R2.

## Layout

- `config/` — `site.yaml`, `profile.yaml`, optional `theme.yaml` overrides (YAML)
- `content/` — posts, projects, spec pages
- `data/` — taxonomy, stable article IDs, optional YAML data
- `public/` — static assets
- `themes/shigure/` — theme git submodule (not included when you copy; add after `git init`)
- `.github/workflows/agw-sync.yml` — optional AGW GitHub Actions portable writer
- `wrangler.jsonc` — optional Cloudflare Workers deploy
- `wrangler.agw.jsonc.example` — example Worker + R2 (`ANIME_CACHE`) config for AGW

## Commands (standalone site — run from this directory)

All site commands delegate to the theme checkout at `themes/shigure/scripts/site/` (same scripts for every standalone site).

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Local dev (prepares `.shigure/`, watches site files) |
| `pnpm new-post <slug>` | New post + stable article ID |
| `SITE_URL=https://your.domain pnpm build` | Production build |
| `SITE_URL=https://your.domain pnpm deploy` | Workers build + `wrangler deploy` |
| `pnpm agw:sync` | Anime Gateway portable writer sync (Workers/R2) |
| `pnpm upgrade-theme -- <published-release-tag-or-sha>` | Bump `themes/shigure` to a published tag or SHA |
| `pnpm clean` | Remove `.shigure/` |

```sh
git submodule add https://github.com/Skyline-Gazer/Shigure.git themes/shigure
git -C themes/shigure checkout <published-release-tag-or-commit-sha>
pnpm install   # optional lockfile in site root if you add one
pnpm dev
```

Commit the submodule **gitlink** as the version lock. Pin a **published stable release tag** or a **commit SHA**, never a moving branch. Do not use a tag that has not been published as a release — before a release tag exists, pin a commit SHA.

### Upgrade and rollback

- Upgrade: `pnpm upgrade-theme -- <published-release-tag-or-commit-sha>`, then commit the updated submodule gitlink and rebuild/redeploy. With no target, `pnpm upgrade-theme` selects the newest stable GitHub Release when one exists.
- Rollback: pin the previous tag or commit SHA (`pnpm upgrade-theme -- <previous-tag-or-sha>` or `git -C themes/shigure checkout <previous-tag-or-sha>`), then rebuild/redeploy and commit the gitlink. For Worker deployments, Cloudflare's version rollback can also restore a prior deployment.

## Optional Anime Gateway (AGW)

AGW runs Bangumi/MAL pages and GitHub Cards on Cloudflare Workers with R2 storage. Start from `wrangler.agw.jsonc.example` for the Worker and R2 binding (`ANIME_CACHE`). The included `.github/workflows/agw-sync.yml` is a scheduled/manual GitHub Actions portable writer that syncs Bangumi/MAL snapshots and the public layer to your R2 bucket without rebuilding the site or redeploying the Worker. Configure the workflow's secrets and variables (R2 S3 credentials, bucket, account/endpoint/region, and upstream Bangumi/MAL tokens); set the repository variable `AGW_WRITER_ENABLED` to `false` to disable scheduled runs. Run `pnpm agw:sync` for a local sync.

## Theme development (inside the Shigure repo)

Do **not** rely on `pnpm dev` from this folder while `exampleSite` still lives inside the theme repository — there is no `themes/shigure` submodule there. From the **repository root**, run `pnpm dev` / `pnpm build` (those use `scripts/site/` and `exampleSite/` automatically).

## Theme version policy

- No branch tracking for production (`dev` is for theme development, `master` is for stable releases, `upstream` tracks original Firefly).
- Pin the submodule to a **published stable GitHub Release** tag or a commit SHA.
- Do not install an unpublished tag before a release exists; use a commit SHA.
- `pnpm upgrade-theme` defaults to the newest stable Release when one is available.

## Optional CMS

`.pages.yml` is for [Pages CMS](https://pagescms.org/) only; removing it does not affect `pnpm build`.

## Upstream and license

Shigure is a fork of [CuteLeaf/Firefly](https://github.com/CuteLeaf/Firefly) (based on [Fuwari](https://github.com/saicaca/fuwari)). Upstream Firefly and Fuwari are MIT-licensed; see the theme repository's `LICENSE` (copyright saicaca, CuteLeaf; Shigure modifications © contributors). Retain upstream copyright notices in distributions.
