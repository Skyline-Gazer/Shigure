# Issue #92 WP04 — Pages CMS, `config/`, and `data/`

## What landed

- Root **`config/`** — `site.yaml`, `profile.yaml` (Zod-validated, merged in `src/config/*.ts`).
- Root **`data/`** — `friends.yaml`, `sponsor.yaml` wired to existing Friends / Sponsor pages.
- Root **`.pages.yml`** — Collections for `content/posts`, `content/projects`, `content/spec`; file entries for config and data; media paths documented in-file.
- Root **`assets/`** — README describing user vs `src/assets` vs `public/` (demo avatar still at `src/assets/images/avatar.avif`).

Missing YAML files do not change behavior: TypeScript defaults in `src/config/*.ts` still apply.

## Verified locally (no GitHub OAuth)

| Check | Command / action | Result |
|-------|------------------|--------|
| Unit tests | `pnpm test` | Root YAML loader + existing suites |
| Types | `pnpm type-check` | Pass |
| Astro | `pnpm check` | Pass |
| Production build | `pnpm build` | Pass |
| Config load | Build uses `config/site.yaml` title **Shigure** | Same as pre-migration defaults |
| Zod strictness | `root-yaml.test.ts` unknown keys | Build-time throw |

## `.pages.yml` coverage matrix (local schema review, not OAuth)

| Capability | In `.pages.yml` | Local validation | OAuth CMS |
|------------|-----------------|------------------|-----------|
| Markdown / MDX posts | `content/posts` collection, MDX body | Build + Zod | **PENDING** |
| Page Bundle / subfolders | `subfolders: true`, relative `image` field | WP01 sample + docs | **PENDING** |
| Relative / co-located images | Documented in `.pages.yml` header + media paths | Image pipeline in build | **PENDING** |
| Multilingual (`lang`, `translationKey`) | Post fields | Resolver tests | **PENDING** |
| Category / tags / series | Post fields; taxonomy YAML files | Taxonomy build | **PENDING** |
| Friends / sponsor data | `data/*.yaml` | Friends page render | **PENDING** |
| Site / profile config | `config/site.yaml`, `profile.yaml` | Zod + build | **PENDING** |
| Save preserves unknown fields | `settings.content.merge: true` | Not exercised without CMS | **PENDING** |

## PENDING — requires Pages CMS + GitHub OAuth

These steps need connecting **Skyline-Gazer/Shigure** in [Pages CMS](https://app.pagescms.org/) with repository write access:

1. Import `.pages.yml` (or let auto-configure read the committed file).
2. Edit a post (title/body), save commit, run `pnpm build` — confirm Astro content schema accepts the diff.
3. Upload a post image in a Page Bundle — confirm relative `image` path matches loader expectations.
4. Edit `config/site.yaml` navbar title — rebuild and spot-check layout.
5. Add one friend in `data/friends.yaml` — open `/friends/`.
6. Trigger host preview (Cloudflare / Vercel) after CMS commit if configured.

Document results in the PR for #92 when OAuth verification is done.

## Secrets

No API tokens, MAL `clientId`, comment keys, or AGW secrets were moved into `config/` or `data/`. They remain environment / `src/config` modules not exposed in `.pages.yml`.