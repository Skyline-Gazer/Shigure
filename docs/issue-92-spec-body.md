**状态 · 2026-12-28：** Owner 已接受代码交付；**补充验收完成**（#116）。HOLD 已解除。Pages CMS OAuth 为可选项，未阻塞收尾。

## 交付摘要（勿覆盖上文 SPEC — 进度请追加 Issue 评论）

| WP | PR | dev 说明 |
|----|-----|----------|
| WP01 | #105 | `content/` 迁移、Page Bundle、permalink |
| WP02 | #106 | Taxonomy、词页分页 |
| WP03 | #107 | SEO、RSS、taxonomy hreflang |
| WP04 | #108 | `config/`、`data/`、`.pages.yml` |
| WP05 | #109 | `validate-content`、new-post |
| 修补 | #110 | CMS taxonomy 字段、Swup 回退 |
| 补充 | #116+ | joint preview、vocab 路径、CMS 可选化 |

**dev HEAD：** 见最新 `origin/dev`。Pages CMS：**可选**（`docs/issue-92-pages-cms.md`）。

---

**以下八项为 Owner 裁决（优先于下文同类备选项）。保留原有验收要求。**

1. **文章组织 C** — 单文件 Markdown/MDX 与 Page Bundle 共存。支持多级目录，Bundle 入口为 `index.md` 或 `index.mdx`。
2. **多语言 A** — 默认语言无后缀，译文采用文件名后缀。复用 translationKey，保留列表方案 C。本阶段不引入按语言分目录。
3. **永久链接 B+C** — 显式 slug 优先；冲突报错；aliases；既有 URL 兼容。
4. **分类、标签与系列** — 单级分类，词表可选，隐式收录；term ID + slug；系列独立。
5. **配置** — 用户 YAML，`config/`；逻辑与 Zod 在 TypeScript。
6. **资源** — Bundle 相对路径；根 `assets/`；禁止整目录公开。
7. **Pages CMS（可选）** — 保留 `.pages.yml` 作轻量编辑入口；**不**改变内容架构；删除 `.pages.yml` 后须能独立构建；OAuth 在线验证为**可选项**，不阻塞收尾。
8. **内容诊断** — 复用构建；冲突阻断；未知 FM / 坏链警告。

> 写入脚本安全序列化、taxonomy 去重等补充要求仍有效。

## 目标与依据

采用 Hugo 式内容组织，保留 Astro 原生集合与单 Worker。参考 Suntory #15、#20 及 Shigure 既有方案 C。

## 工作包 WP01–WP05

- [x] **WP01 · 内容目录与 Page Bundle** — 验收：既有 URL、Bundle 资源、构建通过。
- [x] **WP02 · Taxonomy** — 验收：词表/隐式/分页/Scheme C 聚合。
- [x] **WP03 · 文章身份、i18n 与 SEO** — 验收：URL/RSS/sitemap/翻译组稳定。
- [x] **WP04 · 配置与 Pages CMS** — 验收：`config/`/`data/` + Zod + `pnpm build` **PASS**；`pnpm verify:no-pages-yml` **PASS**；Pages CMS OAuth **可选，未验证**。
- [x] **WP05 · 内容诊断** — 验收：阻断/警告、new-post 安全。

## Taxonomy × i18n 联合验收

分开 translationKey 与 taxonomy term ID；先 Scheme C 选文再聚合；语言切换分页回退；SEO hreflang 仅真实等价页；最小样例 A/B/C（隔离 preview：`pnpm build:joint-preview`，见 `docs/issue-92-joint-acceptance.md`）。

## 后续专项（HOLD）

#93–#97 等见索引；#25 评论 HOLD。#93/#95 已另案启动。

## 执行边界

不移植 Suntory 分发/独立 CLI/额外 CI；不改 AGW 运行时 R2；PR 合入 `dev`。