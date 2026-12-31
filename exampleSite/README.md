# Shigure example site

Official **exampleSite** for the Shigure theme. Use it as a template for a standalone site: copy this folder (not the whole theme repo), add `themes/shigure` as a git submodule, and keep your content here.

## Layout

- `config/` — `site.yaml`, `profile.yaml`, optional `theme.yaml` overrides
- `content/` — posts, projects, spec pages
- `data/` — taxonomy, stable article IDs, optional YAML data
- `public/` — static assets
- `themes/shigure/` — theme git submodule (not included when you copy; add after `git init`)
- `wrangler.jsonc` — optional Cloudflare Workers deploy

## Commands (standalone site — run from this directory)

All site commands delegate to the theme checkout at `themes/shigure/scripts/site/` (same scripts for every standalone site).

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Local dev (prepares `.shigure/`, watches site files) |
| `pnpm new-post <slug>` | New post + stable article ID |
| `SITE_URL=https://your.domain pnpm build` | Production build |
| `pnpm deploy` | Workers build + `wrangler deploy` |
| `pnpm agw:sync` | Anime Gateway portable writer sync |
| `pnpm upgrade-theme` | Bump `themes/shigure` to a Release tag or SHA |
| `pnpm clean` | Remove `.shigure/` |

```sh
git submodule add https://github.com/Skyline-Gazer/Shigure.git themes/shigure
git -C themes/shigure checkout <tag-or-commit>
pnpm install   # optional lockfile in site root if you add one
pnpm dev
```

## Theme development (inside the Shigure repo)

Do **not** rely on `pnpm dev` from this folder while `exampleSite` still lives inside the theme repository — there is no `themes/shigure` submodule there. From the **repository root**, run `pnpm dev` / `pnpm build` (those use `scripts/site/` and `exampleSite/` automatically).

## Theme version policy

- No branch tracking for production (`dev` / `main` are for theme development).
- Pin the submodule to a **stable GitHub Release** tag or commit SHA.
- `pnpm upgrade-theme` defaults to the newest stable Release.

## Optional CMS

`.pages.yml` is for [Pages CMS](https://pagescms.org/) only; removing it does not affect `pnpm build`.