# Repository Guidelines

## Project Structure & Module Organization

Shigure is an Astro 7 theme with Svelte islands and TypeScript configuration. Theme source lives in `src/` (routes, layouts, components, plugins, `src/config`), plus `modules/` and `worker/` for gateways. **Site content** for development and CI belongs in `exampleSite/` (config, content, data, public); the prepared build tree is `exampleSite/.shigure/`. Shared site commands are in `scripts/site/`. Test-only markdown fixtures are under `tests/fixtures/`.

## Build, Test, and Development Commands

Use `pnpm`; the `preinstall` script enforces it.

- `pnpm dev` or `pnpm start`: prepare `exampleSite` and run Astro in `exampleSite/.shigure/`.
- `pnpm check`: Astro diagnostics on the prepared example site.
- `pnpm type-check`: run TypeScript with `--noEmit`.
- `pnpm format`: format `src` with Biome.
- `pnpm lint`: run Biome checks and safe fixes on `src` and `scripts`.
- `pnpm test`: run Vitest (`modules/github-card/server`, `modules/anime/server`, `src/i18n`, `src/utils`).
- `pnpm test:ghc` / `pnpm test:agw`: targeted gateway test suites.
- `SITE_URL=… pnpm build`: full pipeline via `exampleSite/.shigure/` (`build:theme` in `package.json`).
- `pnpm preview`: preview the production build locally.
- `pnpm new-post`: scaffold a new content post.

## Coding Style & Naming Conventions

Biome is the formatter and linter. It uses tabs for indentation and double quotes for JavaScript/TypeScript strings. Keep Astro and Svelte components in `PascalCase` (`PostCard.astro`, `Search.svelte`), config modules in `camelCase` ending with `Config.ts`, and utilities in descriptive kebab case such as `date-utils.ts`. Keep `src/types` aligned with `src/config`. Avoid unrelated formatting churn.

## Testing Guidelines

There is no dedicated unit-test framework configured. Before submitting changes, run `pnpm check`, `pnpm type-check`, `pnpm test`, and `pnpm build` for rendering, content, or generated asset work. For visual or interactive changes, verify with `pnpm dev` or `pnpm preview` and include screenshots in the PR. Name future tests near the feature they cover, using the local file name as the stem.

## Commit & Pull Request Guidelines

Use Conventional Commits, matching the current history: `feat: ...`, `fix: ...`, and `chore: ...`. Keep commits and PRs focused on one concern. PRs should include a concise summary, linked issues when relevant, validation commands run, and screenshots for UI changes. Discuss major features or design changes in an issue or discussion before implementation.

## Security & Configuration Tips

Do not commit secrets, tokens, or service keys in config files. Keep deployment-specific settings in the target platform environment, and review generated files such as `dist`, `src/constants/lqips.json`, and `src/constants/icons.ts` before committing them.
