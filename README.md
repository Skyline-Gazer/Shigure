# Shigure

**Shigure** is a personal-site theme and toolchain: [Astro 7](https://astro.build/) + [Svelte 5](https://svelte.dev/), multilingual posts, SEO/RSS/llms exports, optional Bangumi/MAL (**Anime Gateway**) and GitHub Card caching on [Cloudflare Workers](https://developers.cloudflare.com/workers/).

This repository is a maintained fork of [CuteLeaf/Firefly](https://github.com/CuteLeaf/Firefly) (itself from [Fuwari](https://github.com/saicaca/fuwari)). Shigure adds standalone-site workflows and deployment patterns described below. Licensed under the [MIT License](LICENSE) — retain upstream copyright notices in distributions.

## Quick start (standalone site)

Use the in-repo **starter template** — your content and config live outside the theme:

1. Copy [`starter/`](starter/README.md) into a new folder and `git init`.
2. Add the theme as a submodule and **pin a version** (Release tag or commit SHA — see [starter README](starter/README.md)).
3. `pnpm install` → `pnpm dev` → edit `config/`, `content/`, `data/`, `public/`.

```sh
git submodule add https://github.com/Skyline-Gazer/Shigure.git themes/shigure
git -C themes/shigure checkout <tag-or-commit>
pnpm install && pnpm dev
```

Generated `.shigure/` is disposable (`pnpm clean`). Your site repo holds the submodule **gitlink** as the version lock.

## Commands (starter site root)

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Local dev with file watch |
| `pnpm new-post <slug>` | New post + stable article ID |
| `SITE_URL=https://your.domain pnpm build` | Production build |
| `pnpm deploy` | Workers build + `wrangler deploy` |
| `pnpm upgrade-theme` | Bump theme to latest stable Release (or `-- <tag\|sha>`) |

Details: **[starter/README.md](starter/README.md)** · **[docs/standalone-site.md](docs/standalone-site.md)**

## Theme developers (this repo)

Clone **Skyline-Gazer/Shigure** directly when hacking the theme:

```sh
pnpm install
pnpm dev          # theme demo site in-repo
pnpm build        # full pipeline (GHC/AGW manifests, LQIPs, Pagefind, …)
pnpm test
```

Configure the demo via `config/site.yaml`, `src/config/*.ts`, etc. — not the standalone starter layout.

## Cloudflare Workers

- **Blog only:** site `wrangler.jsonc` — static assets + Worker shell (see `starter/wrangler.jsonc`).
- **Anime Gateway / R2 / GHA writer:** `starter/wrangler.agw.jsonc.example` and `.github/workflows/agw-sync.yml` — R2 bucket + S3 API tokens in GitHub Secrets; Worker is read-only (no Cron). Reuses this repo’s `worker/` and `modules/` (no second implementation).

Deploy from the prepared site: `SITE_URL=… pnpm deploy` (runs inside `.shigure/`).

More: [Firefly-Docs/en/anime-gateway-deploy.md](Firefly-Docs/en/anime-gateway-deploy.md) (gateway semantics; paths apply to Shigure).

## Theme version policy

- **No branch tracking** for production sites (`dev` / `main` are for theme development only).
- **Install / upgrade:** Git submodule tag or SHA; default `pnpm upgrade-theme` uses the newest **stable GitHub Release**.
- **Rollback:** reset submodule pointer, commit, rebuild.

## Documentation

| Topic | Location |
| --- | --- |
| Standalone sites | [docs/standalone-site.md](docs/standalone-site.md) |
| Starter template | [starter/README.md](starter/README.md) |
| Theme docs (zh) | [Firefly-Docs/](Firefly-Docs/) |
| English README (legacy layout) | [README.en.md](README.en.md) |

## Upstream & license

- **MIT** — see [LICENSE](LICENSE) (copyright saicaca, CuteLeaf; Shigure modifications © contributors).
- Upstream: [Firefly](https://github.com/CuteLeaf/Firefly) / [Fuwari](https://github.com/saicaca/fuwari). This project is not affiliated with CuteLeaf’s demo hosting or docs URLs unless you configure them yourself.