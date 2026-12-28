# User configuration (`config/`)

YAML files here are edited via [Pages CMS](https://pagescms.org/) (see root `.pages.yml`) or directly in Git. Each field has a single source: values live in YAML, while defaults, validation, and advanced behavior stay in `src/config/*.ts` with Zod.

| File | Consumed by | Purpose |
|------|-------------|---------|
| `site.yaml` | `siteConfig.ts` | Site title, description, language, page toggles |
| `profile.yaml` | `profileConfig.ts` | Avatar path, name, bio, social links |

Structured lists (friends, sponsors) live in `data/` instead.