# Shigure standalone starter

You own `config/`, `content/`, `data/`, `public/`, and `wrangler.jsonc`. The Shigure **theme** is a **Git submodule** at `themes/shigure` (`.gitmodules` + gitlink in **your** repo). `.shigure/` is generated and disposable.

Requires Git, Node 24+, and pnpm.

## First-time: new site repository

Copy this `starter/` folder, then:

```sh
git init
git submodule add https://github.com/Skyline-Gazer/Shigure.git themes/shigure
```

Lock a theme version (pick one):

```sh
# Stable Release (after Shigure publishes GitHub Releases):
git -C themes/shigure checkout v1.0.0

# No Release yet — explicit commit SHA (see github.com/Skyline-Gazer/Shigure/commits/dev):
git -C themes/shigure checkout 6f6eec0a4436cfe926bb03b2cd53149ffca56114
```

```sh
git add .gitmodules themes/shigure
git commit -m "Add Shigure theme submodule"
pnpm install
pnpm dev
```

Do **not** use `branch =` in `.gitmodules` or `git submodule update --remote`.

## Clone an existing site

```sh
git clone <your-site-repo> my-blog && cd my-blog
git submodule update --init --recursive
pnpm install && pnpm dev
```

The committed **gitlink** is the only version lock.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Sync `.shigure/`, watch site files, Astro dev |
| `pnpm new-post <slug>` | New post + stable article ID |
| `SITE_URL=https://your.domain pnpm build` | Build → `.shigure/dist/` |
| `pnpm clean` | Remove `.shigure/` only |
| `pnpm deploy` | `CF_WORKERS=1` build + Wrangler deploy from `.shigure/` |
| `pnpm upgrade-theme` | Latest stable **Release** tag + re-sync |
| `pnpm upgrade-theme -- v1.0.0` | Explicit Release tag |
| `pnpm upgrade-theme -- <sha>` | Explicit commit SHA |

Optional: `export PNPM_STORE_DIR=…` if install runs out of disk space.

Config: `config/theme.yaml`, `config/site.yaml`, `config/profile.yaml`. See `themes/shigure/docs/standalone-site.md`.

## Theme install / upgrade / rollback

- **Install:** submodule add → `git -C themes/shigure checkout <Release-tag-or-SHA>` → commit gitlink.
- **Upgrade (default):** `pnpm upgrade-theme` → commit updated `themes/shigure` pointer.
- **No Release:** `pnpm upgrade-theme -- <full-or-short-sha>` only.
- **Rollback:** `git -C themes/shigure checkout <old-sha>`, commit, rebuild.

Theme sync never overwrites your `config/`, `content/`, `data/`, `public/`, or stable IDs.

## Cloudflare Workers

Place **`wrangler.jsonc` at the site root before `pnpm build` / `pnpm deploy`** (copied into `.shigure/`).

- **Blog only:** included `wrangler.jsonc` (assets + Worker, no R2/Cron).
- **Anime Gateway:** copy `wrangler.agw.jsonc.example` → `wrangler.jsonc`, set `name` and your **R2** bucket (not production `anime-cache`), enable Bangumi/MAL in `config/site.yaml` and theme config. **Sync runs in GitHub Actions** (`.github/workflows/agw-sync.yml`): set repository secrets `BANGUMI_ACCESS_TOKEN`, `MAL_CLIENT_ID` (if MAL), `AGW_R2_ACCESS_KEY_ID`, `AGW_R2_SECRET_ACCESS_KEY`, and vars `AGW_R2_BUCKET`, `CLOUDFLARE_ACCOUNT_ID`. Schedule `0 20 * * *` UTC; use **Actions → AGW sync → Run workflow** for the first full sync. The Worker only **reads** R2 (no Cron).

```sh
SITE_URL=https://your.workers.dev pnpm deploy
```