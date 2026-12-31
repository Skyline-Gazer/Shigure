# Shigure

**Shigure** is a personal-site theme and toolchain: [Astro 7](https://astro.build/) + [Svelte 5](https://svelte.dev/), multilingual posts, SEO/RSS/llms exports, optional Bangumi/MAL (**Anime Gateway**) and GitHub Card caching on [Cloudflare Workers](https://developers.cloudflare.com/workers/).

Fork of [CuteLeaf/Firefly](https://github.com/CuteLeaf/Firefly) ([Fuwari](https://github.com/saicaca/fuwari)). Licensed under [MIT](LICENSE) — retain upstream copyright notices in distributions.

## Quick start (standalone site)

1. Copy [`exampleSite/`](exampleSite/README.md) to a new folder and `git init`.
2. Add this theme as a submodule at `themes/shigure` and **pin a version** (Release tag or commit SHA).
3. From your site root: `pnpm install` → `pnpm dev` → edit `config/`, `content/`, `data/`, `public/`.

```sh
git submodule add https://github.com/Skyline-Gazer/Shigure.git themes/shigure
git -C themes/shigure checkout <tag-or-commit>
pnpm install && pnpm dev
```

`.shigure/` is disposable (`pnpm clean`). Your site repo holds the submodule **gitlink** as the version lock.

Site commands live in `themes/shigure/scripts/site/` and are wired from your site `package.json` (see `exampleSite/package.json`).

## Theme development (this repo)

```sh
pnpm install   # or devbox-install install
pnpm dev       # prepares exampleSite → exampleSite/.shigure, Astro HMR
SITE_URL=https://example.com pnpm build
pnpm test
pnpm check
```

Official preview content is [`exampleSite/`](exampleSite/) only. Theme sources stay at the repo root (`src/`, `modules/`, `worker/`).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Engineering notes: [AGENTS.md](AGENTS.md).

## Upstream

MIT — [LICENSE](LICENSE) (copyright saicaca, CuteLeaf; Shigure modifications © contributors). Extended documentation that lived in `docs/` and `Firefly-Docs/` remains recoverable from git history at `0f2aa9900ce98d24d8f91c248e5dfa72ca41a899`.