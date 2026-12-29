# Integration preview — personalization audit

**Repository:** `/home/ian/workspace/Firefly`  
**Baseline:** `origin/dev` @ `58ebd735`  
**Audit date:** 2026-12-29  
**Scope:** Site identity, CMS YAML, `src/config/*`, user content under `content/`, `public/` / `assets/`, `.pages.yml`, analytics / comment / sponsor-related settings.  
**Out of scope:** Test fixtures, `Firefly-Docs/`, upstream README badges, build-only export/joint preview trees (noted where they affect production).

This audit flags **demo / upstream placeholders** and **inconsistent branding** for a Shigure-oriented integration preview. It does **not** prescribe edits to committed post/spec bodies here — suggested actions are **keep / replace / remove (pending owner)**.

## Owner verdict (2026-12-29)

- **P01–P10:** retain current `dev` defaults; **no** personalization change work in this integration-preview phase.
- Do **not** clean demo content, replace brand/user assets, or require Owner profile backfill for preview sign-off.
- This document remains reference only; items below are **not** blockers for public integration preview acceptance.

---

## Executive summary

| Signal | State |
|--------|--------|
| **CMS site identity** (`config/site.yaml`) | Partially personalized — **Shigure** title, description, keywords; page toggles match a personal blog (friends, projects, bangumi, sponsor on; MAL off). |
| **Sidebar profile** (`config/profile.yaml`) | **Upstream placeholder** — name **Mark**, generic bio; avatar path points at theme demo asset. |
| **Spec / about content** | **Upstream CuteLeaf persona** (夏叶 / 夏夜流萤, `blog.cuteleaf.cn`) — conflicts with Shigure + Mark profile. |
| **Published posts** | **Eight upstream theme showcase articles** (category `文章示例`, Firefly/Fuwari links, pinned `firefly.md`); still indexed in production builds. |
| **Projects** | **Two entries:** upstream **Firefly** promo + **example-project** scaffold (`draft: false`, ships in prod). |
| **Friends list** | **Empty** (`data/friends.yaml`); friends page prose is upstream template in `content/spec/friends.mdx`. |
| **Sponsor** | **Template methods** (Alipay/WeChat QR paths) with **empty** title/description and **no sponsor list**; QR images present under `public/`. |
| **TypeScript config** | **Mixed:** Shigure defaults in `siteConfig.ts` identity block, but **Firefly deploy URL**, **Firefly logos/favicons**, **CuteLeaf Bangumi/MAL/giscus/disqus** residues remain. |
| **Analytics** | **Disabled** (empty IDs) — safe placeholder. |
| **Comments** | **`type: none`** — providers contain **upstream demo endpoints** only if enabled later. |

---

## 1. CMS identity (`config/`)

| Item | Current state | Config path | Suggested action |
|------|---------------|-------------|------------------|
| Site title / navbar | **Shigure** (integration target) | `config/site.yaml` | **Keep** — align profile and spec content to same persona. |
| Description / keywords | Shigure 个人博客; keyword set includes Shigure, Astro, 博客 | `config/site.yaml` | **Replace (pending owner)** — refine keywords/description for real site positioning. |
| `siteStartDate` | `2025-01-01` | `config/site.yaml` | **Replace (pending owner)** — set actual launch date. |
| Timezone / lang | `Asia/Shanghai`, `zh_CN` | `config/site.yaml` | **Keep** unless owner changes locale. |
| Page toggles | friends, projects, bangumi, sponsor **on**; MAL **off** | `config/site.yaml` | **Keep** — matches tests (`optional-features` Shigure toggles); disable pages without content when going live. |
| Profile name / bio | **Mark** / `Hello, I'm Mark.` | `config/profile.yaml` | **Replace (pending owner)** — upstream Fuwari-style default; inconsistent with Shigure and `about.md`. |
| Profile avatar path | `assets/images/avatar.avif` (file lives at `src/assets/images/avatar.avif` per `assets/README.md`) | `config/profile.yaml` | **Replace (pending owner)** — migrate avatar to `assets/images/` or update path after upload. |
| Profile links | RSS only | `config/profile.yaml` | **Replace (pending owner)** — add GitHub, email, etc. |
| TS fallback defaults | Same **Mark** defaults if YAML missing | `src/config/profileConfig.ts` (`PROFILE_DEFAULTS`) | **Replace (pending owner)** — optional: change defaults to Shigure to avoid silent regression. |
| TS identity defaults | Shigure block mirrors `site.yaml` | `src/config/siteConfig.ts` (`SITE_IDENTITY_DEFAULTS`) | **Keep** for fork; ensure deploy uses `config/site.yaml` as source of truth. |

---

## 2. Site technical config (`src/config/` — not in CMS YAML)

| Item | Current state | Config path | Suggested action |
|------|---------------|-------------|------------------|
| Canonical `site_url` fallback | `https://firefly.r7a.workers.dev` when `SITE_URL` unset | `src/config/siteConfig.ts` | **Replace (pending owner)** — set **`SITE_URL`** (or `PUBLIC_SITE_URL`) at deploy; update fallback to production Shigure origin. |
| RSS GUID legacy groups | All demo post URLs on `firefly.r7a.workers.dev` | `data/rss-guid-legacy.yaml` | **Replace (pending owner)** — regenerate/migrate when production URL is fixed (feeds/permalinks). |
| Navbar logo | Firefly light/dark PNGs, alt `🍀` | `src/config/siteConfig.ts` | **Replace (pending owner)** — custom logo or icon for Shigure. |
| Favicon | `/favicon/firefly-32.png` (+ themed variants in `public/favicon/`) | `src/config/siteConfig.ts`, `public/favicon/*` | **Replace (pending owner)** — Shigure favicon set. |
| Bangumi integration | **Enabled**, `userId: "821993"` (upstream demo user), dynamic mode | `src/config/siteConfig.ts` | **Replace (pending owner)** — set owner's Bangumi ID or disable page in `config/site.yaml`. |
| MAL integration | Page **off** but `username: "cuteleaf"`, embedded `clientId` | `src/config/siteConfig.ts` | **Remove or replace (pending owner)** — clear credentials if unused; register own MAL app if enabling `pages.mal`. |
| Anime gateway | `enabled: true` | `src/config/siteConfig.ts` | **Keep** for Cloudflare/Shigure deployment model; confirm R2/worker setup separately. |
| Wallpaper credits | **Placeholder** author/title/`example.com` for all bundled wallpapers | `src/config/backgroundWallpaper.ts` | **Replace or remove (pending owner)** — real attribution or `credit.enable: false`. |
| Wallpaper assets | Bundled d1–d6 / m1–m6 under `src/assets/images/` | `src/assets/images/DesktopWallpaper/*`, `MobileWallpaper/*` | **Replace (pending owner)** — owner media or keep stock with proper credit. |
| Sidebar ad slot | **Disabled** (`enable: false`) but config points to `ad1.webp` + third-party **号卡** affiliate URL | `src/config/sidebarConfig.ts`, `public/assets/images/ad/ad1.webp` | **Remove or replace (pending owner)** before enabling ads; **keep disabled** for preview. |
| Display settings panel | **`enable: true`** (large client bundle) | `src/config/displaySettingsConfig.ts` | **Replace (pending owner)** — set `false` or `PUBLIC_DISPLAY_SETTINGS=false` for production perf. |
| License banner default | CC BY-NC-SA 4.0 | `src/config/licenseConfig.ts` | **Keep** unless owner picks another default license. |
| Footer HTML | Empty template comment only | `src/config/FooterConfig.html` | **Replace (pending owner)** — ICP, copyright, theme credit as desired. |
| RSS template theme URL | Points to `CuteLeaf/Firefly` | `src/pages/rss.xml.ts` | **Keep** (accurate theme attribution) or **replace** if fork rebrands RSS metadata. |

---

## 3. Analytics, comments, sponsor

| Item | Current state | Config path | Suggested action |
|------|---------------|-------------|------------------|
| Google Analytics | Empty ID | `src/config/analyticsConfig.ts` | **Keep** — no tracking until owner sets ID. |
| Microsoft Clarity | Empty ID | `src/config/analyticsConfig.ts` | **Keep**. |
| Umami | Empty `websiteId`; default `cloud.umami.is` script URLs | `src/config/analyticsConfig.ts` | **Keep** — configure when owner has Umami site. |
| 51.la | Empty ID | `src/config/analyticsConfig.ts` | **Keep**. |
| Comment system | **`type: "none"`** (comments off) | `src/config/commentConfig.ts` | **Keep** for preview. |
| Twikoo preset | `twikoo.vercel.app` demo `envId` | `src/config/commentConfig.ts` | **Replace (pending owner)** before switching `type` to `twikoo`. |
| Waline preset | `waline.vercel.app` demo | `src/config/commentConfig.ts` | **Replace (pending owner)** if enabling Waline. |
| Giscus preset | Repo **`CuteLeaf/Firefly`** + repo/category IDs | `src/config/commentConfig.ts` | **Replace (pending owner)** — must point to owner's GitHub discussions repo. |
| Disqus preset | Shortname **`firefly`** | `src/config/commentConfig.ts` | **Replace (pending owner)** if enabling Disqus. |
| Artalk preset | `artalk.example.com` | `src/config/commentConfig.ts` | **Replace (pending owner)** if enabling Artalk. |
| Twikoo custom CSS | `/assets/css/twikoo-custom.css` | `public/assets/css/twikoo-custom.css` | **Keep** — harmless until Twikoo enabled. |
| Comment thread legacy map | Demo slugs → post paths | `data/comment-thread-legacy.yaml` | **Keep** for migration; extend when comments go live. |
| Sponsor page copy | Empty title/description; generic **usage** paragraph (theme default Chinese) | `data/sponsor.yaml` | **Replace (pending owner)** — personalize copy. |
| Sponsor methods | Alipay + WeChat **enabled** with `/assets/images/sponsor/*.png` | `data/sponsor.yaml`, `public/assets/images/sponsor/` | **Replace (pending owner)** — swap QR images for real codes or **disable** methods until ready. |
| ko-fi / 爱发电 | Disabled, empty | `data/sponsor.yaml` | **Keep** or configure per owner. |
| Sponsors list | **Empty** | `data/sponsor.yaml` | **Keep** — populate when applicable. |
| Sponsor TS defaults | Duplicate of YAML template | `src/config/sponsorConfig.ts` | **Keep** — fallback only. |

---

## 4. Friends & social page

| Item | Current state | Config path | Suggested action |
|------|---------------|-------------|------------------|
| Friends link list | **Empty** (`links: []`) | `data/friends.yaml` | **Replace (pending owner)** — add real friend links or hide friends nav via `config/site.yaml`. |
| Friends page metadata | Empty title/description | `data/friends.yaml` | **Replace (pending owner)**. |
| Friends custom MDX | **Upstream demo site** block: 夏夜流萤, `https://blog.cuteleaf.cn`, CuteLeaf avatar URL, xiaye@msn.com | `content/spec/friends.mdx` | **Replace (pending owner)** — owner site info; **do not edit in this audit pass**. |
| Friends spec title FM | `友情链接` / 与优秀的朋友们一起成长 | `content/spec/friends.mdx` front matter | **Replace (pending owner)** as needed. |

---

## 5. User content — posts (`content/posts/`)

Production loader includes all posts except `!**/_samples/wp05-fixtures/**` and (by default) `!**/_joint-preview/**`. Draft posts are hidden in **production** builds but remain in the repo.

### 5.1 Published upstream showcase posts (visible in prod)

| Item | Current state | Path | Suggested action |
|------|---------------|------|------------------|
| Firefly theme intro | **Pinned**; CuteLeaf demo links; `category: 文章示例` | `content/posts/firefly.md` | **Remove or replace (pending owner)** for go-live; **keep** temporarily for integration/feature preview. |
| Markdown 教程 / extended / mermaid / plantuml | Theme feature demos; CuteLeaf GitHub cards in body | `content/posts/markdown-tutorial.md`, `markdown-extended.md`, `markdown-mermaid.md`, `markdown-plantuml.md` | Same as above. |
| Code examples | Expressive Code showcase | `content/posts/code-examples.md` | Same as above. |
| KaTeX example | Links to CuteLeaf/Firefly | `content/posts/katex-math-example.md` | Same as above. |
| MDX example | CuteLeaf/Firefly references | `content/posts/mdx-example.mdx` | Same as above. |
| Demo images | firefly*.avif, github, obsidian, etc. | `content/posts/images/*` | **Remove (pending owner)** when demo posts removed. |
| Stable IDs / RSS legacy | Mapped for above slugs | `data/article-stable-ids.yaml`, `data/rss-guid-legacy.yaml` | **Keep** until posts deleted or URL migration run. |

### 5.2 Acceptance / QA posts (repo only or dev)

| Item | Current state | Path | Suggested action |
|------|---------------|------|------------------|
| WP05 validation sample | `draft: true` | `content/posts/_samples/wp05-valid.md` | **Keep** — QA; hidden in prod. |
| Taxonomy samples | `draft: true` | `content/posts/_samples/taxonomy-*` | **Keep** — WP02 acceptance. |
| Page bundle demo | `draft: true` | `content/posts/_samples/page-bundle-demo/` | **Keep**. |
| WP05 negative fixtures | Not loaded by Astro | `content/posts/_samples/wp05-fixtures/` | **Keep** — tests only. |
| Joint preview trio | Excluded from default build | `content/posts/_joint-preview/*` | **Keep** — `#92` joint acceptance (`pnpm build:joint-preview`). |

---

## 6. User content — projects & spec

| Item | Current state | Path | Suggested action |
|------|---------------|------|------------------|
| About page | **夏叶** persona; Firefly/Fuwari upstream links; CuteLeaf demo URLs | `content/spec/about.md` | **Replace (pending owner)** — Shigure/about copy; **do not edit in this audit pass**. |
| Firefly 主题模版 project | Published; links to CuteLeaf repo & docs | `content/projects/firefly.md`, `images/firefly.avif` | **Remove or replace (pending owner)** for personal site. |
| 示例项目 | **`draft: false`** — ships in prod; meta-guide + CuteLeaf links in YAML example | `content/projects/example-project.md` | **Remove or set `draft: true` (pending owner)** before go-live. |

---

## 7. Taxonomy data (`data/taxonomy/`)

| Item | Current state | Path | Suggested action |
|------|---------------|------|------------------|
| Categories | Minimal (`network` / 网络) — demo posts use **unregistered** `文章示例` | `data/taxonomy/categories.yaml` | **Replace (pending owner)** — register real categories or retag posts. |
| Tags | Includes **分类样例** for acceptance samples | `data/taxonomy/tags.yaml` | **Keep** for QA tags; add owner tags as needed. |

---

## 8. `public/` and `assets/`

| Item | Current state | Path | Suggested action |
|------|---------------|------|------------------|
| Firefly favicons | Theme branding | `public/favicon/*` | **Replace (pending owner)**. |
| Sponsor QR PNGs | Present (content unknown — treat as **placeholder**) | `public/assets/images/sponsor/alipay.png`, `wechat.png` | **Replace (pending owner)** with real QR or disable sponsor methods. |
| Sidebar ad image | Upstream-style banner | `public/assets/images/ad/ad1.webp` | **Remove (pending owner)** if ads never used. |
| User asset root | **Empty** except README; CMS expects future uploads here | `assets/README.md`, `assets/` | **Keep** — migrate avatar/branding from `src/assets` when ready. |
| Demo avatar | Theme stock image | `src/assets/images/avatar.avif` | **Replace (pending owner)**. |
| OG banner template | `src/assets/og/banner.webp` | `src/assets/og/` | **Keep** unless custom OG art desired. |

---

## 9. `.pages.yml` (Pages CMS)

| Item | Current state | Path | Suggested action |
|------|---------------|------|------------------|
| CMS metadata | Documents posts/projects/spec, `config/site.yaml`, `config/profile.yaml`, `data/friends.yaml`, `data/sponsor.yaml`, taxonomy | `.pages.yml` | **Keep** — not read by Astro build. |
| Post exclusions | `_samples/**`, `_joint-preview/**` hidden from CMS post list | `.pages.yml` | **Keep** — prevents editors touching QA fixtures. |
| Media paths | `assets/images` + `public/assets/images` | `.pages.yml` | **Keep** — align uploads with `assets/README.md`. |

---

## 10. Upstream Firefly / CuteLeaf branding residues (checklist)

Use this as a quick grep-oriented checklist for go-live cleanup (config and content called out above).

| Residue | Where |
|---------|--------|
| `CuteLeaf/Firefly`, `saicaca/fuwari`, `firefly.cuteleaf.cn`, `docs-firefly.cuteleaf.cn`, `blog.cuteleaf.cn` | Demo **posts**, **projects**, **`content/spec/about.md`**, **`content/spec/friends.mdx`**, RSS theme URL |
| `firefly` / Firefly logos & favicon | `src/config/siteConfig.ts`, `public/favicon/`, `src/assets/images/logo/*` |
| `firefly.r7a.workers.dev` | `src/config/siteConfig.ts` fallback, `data/rss-guid-legacy.yaml` |
| Bangumi user `821993` | `src/config/siteConfig.ts`, anime module tests |
| MAL user `cuteleaf` + client id | `src/config/siteConfig.ts` (page currently off) |
| Giscus / Disqus upstream ids | `src/config/commentConfig.ts` |
| Sidebar affiliate ad URL (disabled) | `src/config/sidebarConfig.ts` |
| Profile **Mark** | `config/profile.yaml`, `src/config/profileConfig.ts` |
| Persona **夏叶 / 夏夜流萤** vs **Shigure** | `content/spec/about.md`, `content/spec/friends.mdx` vs `config/site.yaml` |

---

## 11. Recommended owner decision queue (no code changes in this audit)

1. **Unify persona:** Shigure (`site.yaml`) ↔ profile ↔ `about.md` ↔ `friends.mdx`.  
2. **Set deploy URL:** `SITE_URL` + refresh `data/rss-guid-legacy.yaml` / migration scripts as needed.  
3. **Go-live content:** Remove, draft, or replace the eight **文章示例** posts and **example-project** / **firefly** projects.  
4. **Social data:** Bangumi user ID; optional MAL; populate `data/friends.yaml` or disable friends page.  
5. **Sponsor:** Real QR images and copy, or disable sponsor page/methods.  
6. **Branding assets:** Logo, favicon, avatar, wallpaper credit.  
7. **Comments / analytics:** Only when owner has endpoints — replace all demo provider configs first.  
8. **Production tuning:** Turn off display settings panel for prod; keep sidebar ads disabled unless intentional.

---

*Generated by repository scan at baseline `58ebd735`. User-authored Markdown/MDX under `content/` was inspected but not modified.*