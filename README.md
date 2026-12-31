# Shigure

**Shigure** is a personal-site theme and toolchain built with [Astro 7](https://astro.build/) and [Svelte 5](https://svelte.dev/). It is a fork of [CuteLeaf/Firefly](https://github.com/CuteLeaf/Firefly) ([Fuwari](https://github.com/saicaca/fuwari)) and is distributed under the [MIT License](LICENSE); retain upstream copyright notices in distributions.

## Features

- YAML-based site configuration (`config/site.yaml`, `config/profile.yaml`, optional `config/theme.yaml` overrides).
- Four-locale UI & content support (`zh-CN`, `zh-TW`, `en`, `ja`) with Chrome-style article language/translation notices and self-hosted Noto Sans Variable Web Fonts (plus optional external font CDN via `fonts.cdn` in `config/theme.yaml` or `PUBLIC_FONTS_CDN_URL`).
- Page Bundles with attachments, SEO metadata, Open Graph images, underlying RSS feed (`/rss.xml`), sitemap, `llms.txt`, and Markdown exports.
- Pagefind four-locale search, Expressive Code highlighting, Mermaid/PlantUML diagrams, optional comments, analytics, and display/theme-color controls.
- Optional **Anime Gateway** (Bangumi/MAL) and GitHub Card caching on [Cloudflare Workers](https://developers.cloudflare.com/workers/), with R2 storage and a GitHub Actions portable writer.
- Official preview content in [`exampleSite/`](exampleSite/README.md).

## Standalone site

1. Copy [`exampleSite/`](exampleSite/README.md) (not the whole theme repository) to a new folder and `git init`.
2. Add Shigure as a submodule at `themes/shigure` and pin it to a published stable release tag or a commit SHA.
3. From the site root: `pnpm install` → `pnpm dev` → edit `config/` (YAML), `content/`, `data/`, and `public/`.

```sh
git submodule add https://github.com/Skyline-Gazer/Shigure.git themes/shigure
git -C themes/shigure checkout <published-release-tag-or-commit-sha>
pnpm install && pnpm dev
```

Pin the submodule **gitlink** in your site repo as the version lock; do not track a moving branch. Do not check out a tag that has not been published as a release — before a release tag exists, pin a commit SHA.

| Task | Command |
| --- | --- |
| Local dev | `pnpm dev` |
| New post / Page Bundle | `pnpm new-post <slug>` (or `pnpm new-post <bundle>/index`) |
| Production build | `SITE_URL=https://your.domain pnpm build` |
| Deploy to Cloudflare Workers | `SITE_URL=https://your.domain pnpm deploy` |
| Upgrade theme | `pnpm upgrade-theme -- <published-release-tag-or-commit-sha>` |
| Rollback | Pin the previous tag/SHA with `pnpm upgrade-theme -- <previous-tag-or-sha>` (or `git -C themes/shigure checkout …`), then rebuild/redeploy and commit the gitlink |
| Clean prepared output | `pnpm clean` |

`pnpm deploy` builds with `wrangler.jsonc` and deploys the Worker; set `SITE_URL` and configure Wrangler credentials first. `pnpm upgrade-theme` with no target selects the newest stable GitHub Release when one exists. `.shigure/` is disposable. For Worker deployments, Cloudflare's version rollback can also restore a prior deployment.

## Optional Anime Gateway (AGW)

AGW pages (Bangumi/MAL) and GitHub Cards can run on Cloudflare Workers with R2. `exampleSite/` includes `wrangler.agw.jsonc.example` (R2 binding `ANIME_CACHE`), `.github/workflows/agw-sync.yml` (scheduled/manual GitHub Actions portable writer), and `pnpm agw:sync` for local runs. The workflow syncs Bangumi/MAL snapshots and the public layer to R2 without rebuilding the site or redeploying the Worker; configure its R2 S3 credentials, bucket/account variables, and upstream tokens in GitHub Actions secrets/variables.

## Theme development (this repo)

```sh
pnpm install   # or devbox-install install
pnpm dev       # prepares exampleSite → exampleSite/.shigure, Astro HMR
SITE_URL=https://example.com pnpm build
pnpm test
pnpm check
```

Official preview content is [`exampleSite/`](exampleSite/) only. Theme sources stay at the repo root (`src/`, `modules/`, `worker/`).

### Branches

| Branch | Purpose |
| --- | --- |
| `master` | Stable Shigure releases |
| `dev` | Active Shigure development and integration (`dev` → `master` on release) |
| `upstream` | Read-only tracking of [`CuteLeaf/Firefly`](https://github.com/CuteLeaf/Firefly) `master` via scheduled GitHub Actions sync (changes are selectively ported, never auto-merged) |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Engineering notes: [AGENTS.md](AGENTS.md).

## Upstream

Shigure is a fork of [CuteLeaf/Firefly](https://github.com/CuteLeaf/Firefly) (based on [Fuwari](https://github.com/saicaca/fuwari)). Upstream Firefly and Fuwari are MIT-licensed; see [LICENSE](LICENSE) (copyright saicaca, CuteLeaf; Shigure modifications © contributors). Extended documentation that lived in `docs/` and `Firefly-Docs/` remains recoverable from git history at `0f2aa9900ce98d24d8f91c248e5dfa72ca41a899`.
