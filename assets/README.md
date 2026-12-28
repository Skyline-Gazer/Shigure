# User assets (`assets/`)

Shared branding and profile media for CMS uploads (avatar, wallpaper, favicon sources). Paths referenced from `config/` or `data/` should use:

- `assets/...` — files in this directory (served via build copy / static handling in later WPs)
- `assets/images/...` without a leading `/` when the theme optimizes via Astro (`src/assets` convention)

Today the demo avatar remains at `src/assets/images/avatar.avif`; `config/profile.yaml` keeps that path until you migrate files here. Post and project images stay beside their Markdown under `content/`.

Program images (theme chrome, OG templates) remain in `src/assets/`. Direct public URLs (sponsor QR codes) stay in `public/`.