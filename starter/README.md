# Shigure standalone starter

You own `config/`, `content/`, `data/`, `public/`, and `wrangler.jsonc`. The Shigure **theme** is a **Git submodule** at `themes/shigure` (gitlink + `.gitmodules` in **your** site repo — not theme source copied in). Generated `.shigure/` is disposable.

Requires Git, Node 24+, and pnpm.

## First-time: create a new site repository

Copy this `starter/` folder into an empty directory, then:

```sh
git init
git submodule add https://github.com/Skyline-Gazer/Shigure.git themes/shigure
pnpm pin-theme
git add .gitmodules themes/shigure shigure-theme.pin
git commit -m "Add Shigure theme submodule"
pnpm install
pnpm dev
```

`pnpm pin-theme` checks out the commit in `shigure-theme.pin`. Until a stable GitHub **Release** exists, that file is the supported default pin (not `dev` or any branch).

Optional: pin a different commit explicitly: `pnpm pin-theme <40-char-or-short-sha>`.

## Clone an existing site repository

```sh
git clone <your-site-repo> my-blog
cd my-blog
git submodule update --init --recursive
pnpm install
pnpm dev
```

This restores the **committed gitlink** — your locked theme version.

## Daily commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Sync `.shigure/`, watch site files, Astro dev |
| `pnpm new-post <slug>` | New post + stable article ID in `data/` |
| `SITE_URL=https://your.domain pnpm build` | Static / Worker build output in `.shigure/dist/` |
| `pnpm clean` | Remove `.shigure/` only (never deletes site sources) |
| `pnpm deploy` | `CF_WORKERS=1` build + `wrangler deploy` from `.shigure/` |
| `pnpm upgrade-theme` | Latest **stable Release** tag, then re-sync |
| `pnpm upgrade-theme -- v1.0.0` | Explicit Release tag |
| `pnpm upgrade-theme -- <sha>` | Explicit commit SHA |

If `pnpm install` in `.shigure` fails (disk space), set `PNPM_STORE_DIR` to a larger store path and retry.

Theme appearance: `config/theme.yaml`. Site identity: `config/site.yaml`. Profile: `config/profile.yaml`. Details: `themes/shigure/docs/standalone-site.md`.

## Theme version policy

- **No branch tracking** — do not use `branch =` in `.gitmodules` or `git submodule update --remote`.
- **Install:** commit submodule at the SHA from `shigure-theme.pin` (or your chosen tag/SHA).
- **Upgrade (default):** `pnpm upgrade-theme` only moves to the newest non-draft, non-prerelease GitHub Release.
- **No Release yet:** default upgrade exits with instructions; use `pnpm upgrade-theme -- <sha>` or update the pin file and `pnpm pin-theme`.
- **Rollback:** `cd themes/shigure && git checkout <old-sha>`, commit gitlink, `SITE_URL=… pnpm build` (or `pnpm deploy`).

Upgrades re-copy the theme into `.shigure/` only; they do not modify your `config/`, `content/`, `data/`, `public/`, or `data/article-stable-ids.yaml`.

## Cloudflare Workers

Put **`wrangler.jsonc` at the site root before `pnpm build` or `pnpm deploy`** — `prepare-site` copies it into `.shigure/`. Deploy runs inside `.shigure/` where `node_modules/wrangler` and `dist/client` exist.

**Blog-only (no Anime Gateway R2/Cron):** use the included `wrangler.jsonc` (assets + Worker entry only).

**Anime Gateway / Bangumi / GitHub Card:** copy `wrangler.agw.jsonc.example` to `wrangler.jsonc`, set `name`, R2 `bucket_name`, secrets in the dashboard, and enable features in `config/theme.yaml` / `config/site.yaml`. Cron uses `0 20 * * *` (24h) as in the theme Worker.

```sh
SITE_URL=https://your.workers.dev pnpm deploy
```

Do not commit `.shigure/`, `node_modules/`, or secrets.

## What not to commit

- `.shigure/`, `node_modules/`
- Theme **source** as ordinary files — only the **submodule gitlink**
- Build artifacts