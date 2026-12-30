# Shigure standalone starter

Minimal site layout: you own `config/`, `content/`, `data/`, and `public/`; [Shigure](https://github.com/Skyline-Gazer/Shigure) lives as a Git submodule under `themes/shigure`. The `.shigure/` directory is generated and safe to delete.

## First-time setup

```sh
git submodule update --init --recursive themes/shigure
chmod +x dev.sh build.sh clean.sh new-post.sh upgrade-theme.sh
./dev.sh
```

Requires Git, Node 24+, and pnpm. Open `http://localhost:4321` (or the port Astro prints).

## Daily commands

| Script | Purpose |
| --- | --- |
| `./dev.sh` | Sync into `.shigure`, watch site files, run Astro dev |
| `./new-post.sh <slug>` | New post under `content/posts/` + stable article ID |
| `SITE_URL=https://your.domain ./build.sh` | Production build → `.shigure/dist/` |
| `./clean.sh` | Remove `.shigure/` only |
| `./upgrade-theme.sh` | Pull theme `dev` and re-sync |

Theme settings: `config/theme.yaml` (appearance, nav, comments, …). Site identity: `config/site.yaml`. Profile: `config/profile.yaml`. See [standalone-site.md](themes/shigure/docs/standalone-site.md) after submodule init.

## Deploy (Cloudflare Workers)

1. `SITE_URL=https://your.domain ./build.sh`
2. Copy `wrangler.example.jsonc` to `wrangler.jsonc`, set `name`, R2 bucket, and secrets in the dashboard.
3. From `.shigure/`, run `pnpm exec wrangler deploy` (Worker entry and `dist/` come from the prepared tree).

Optional Bangumi / GitHub Card / Anime Gateway knobs live in `config/theme.yaml` (`site.bangumi`, etc.); keep optional pages disabled in `config/site.yaml` until you add the matching content.

## Copy this folder

To start a new repository: copy the whole `starter/` directory, `git init`, commit, then add the submodule if you did not copy `.gitmodules` history:

```sh
git submodule add -b dev https://github.com/Skyline-Gazer/Shigure.git themes/shigure
```

Do not commit `.shigure/`, `node_modules/`, or the `themes/shigure/` checkout (see `.gitignore`).