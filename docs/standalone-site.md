# 独立站点构建

站点根目录维护自己的文件，主题可作为 Git 子模块放在 `themes/shigure`。仓库内提供可复制模板 [`starter/`](../starter/README.md)。已有 Shigure 工程仍可直接执行 `pnpm build`。以下命令在独立站点根目录运行，需要 Git、Node 24 和 pnpm。

空目录最快路径：

```sh
mkdir my-garden && cd my-garden
git init
git submodule add -b dev https://github.com/Skyline-Gazer/Shigure.git themes/shigure
mkdir -p config content/posts content/spec data public
cp themes/shigure/config/site.yaml themes/shigure/config/profile.yaml config/
echo '# About' > content/spec/about.md
printf '%s\n' 'groups: {}' > data/article-stable-ids.yaml
node themes/shigure/scripts/dev-site.mjs .
```

若 `tmpfs` 空间不足导致 `pnpm install` 失败，可为本次 shell 设置 `export PNPM_STORE_DIR="$HOME/.local/share/pnpm/store/v10"` 后重试。

第一次添加主题时也可执行上文的 `git submodule add`；后续检出执行 `git submodule update --init themes/shigure`，使用站点锁定的版本。更新子模块指针后请重新运行 `dev-site.mjs` 或 `prepare-site.mjs`（开发中不会监听主题目录）。

- 复制主题的 `config/site.yaml`、`config/profile.yaml` 到站点同名位置，修改站点名称、语言和个人资料。配置按文件替换，不合并 YAML 字段。
- 在 `content/posts/` 放文章，在 `content/spec/about.md` 写关于页。启用友链时另建 `content/spec/friends.md`。项目放在 `content/projects/`，允许为空。主题示例内容不会进入站点。
- 在站点 `data/article-stable-ids.yaml` 中登记每个文章组的稳定 UUID。迁移时保留旧 ID，同组译文共用。新建时可用 `node -p "crypto.randomUUID()"` 生成一次并提交，构建不会代写。例：

  ```yaml
  groups:
    standalone: 5c28a7f8-02cc-4bd9-a0d1-dac783829002
  ```

- 静态资源放在 `public/`，同名文件覆盖主题资源。文章相对路径资源随文章目录复制。
- 将 `.shigure/` 加入站点的 .gitignore。需要 Workers 时在站点根目录提供自己的 `wrangler.jsonc`，自行配置 Worker 名称、R2 绑定和定时任务。

本地开发（自动同步站点文件并启动 Astro，首次会安装依赖）：

```sh
node themes/shigure/scripts/dev-site.mjs .
```

一次性构建或 CI：

```sh
node themes/shigure/scripts/prepare-site.mjs .
cd .shigure
pnpm install --frozen-lockfile
SITE_URL=https://garden.example pnpm build
```

删除生成目录：

```sh
node themes/shigure/scripts/clean-site.mjs .
```

输出在 `.shigure/dist/`。构建前请换成自己的正式地址。`prepare-site.mjs` 可重复执行，会同步主题与站点覆盖层并清理已删除的文件；不要在 `.shigure/` 里维护文章或配置。

升级时在主题子模块检出目标提交，重新构建，确认后提交新指针。站点可以回退指针。构建不会自动迁移 CMS 配置或发布到云端。

## 主题设置

在准备站点前，把 [示例](theme.example.yaml) 放到站点的 `config/theme.yaml`。示例中的图片路径、Bangumi ID 和评论标识仅供演示，请替换后再使用。可删除不需要的部分。未提供此文件时，独立站点仍使用原有构建流程。

| 维护位置 | 用途 |
| --- | --- |
| `config/site.yaml` | 站点身份、语言、导航标题、页面开关 |
| `config/profile.yaml` | 头像、简介、社交链接 |
| `data/friends.yaml`、`data/sponsor.yaml` | 友链和赞助 |
| `SITE_URL` | 正式站点地址 |
| `config/theme.yaml` | 下表各项 |

| YAML 键 | 配置结构与默认值 |
| --- | --- |
| `site` | [siteConfig](../src/config/siteConfig.ts) |
| `wallpaper` | [backgroundWallpaper](../src/config/backgroundWallpaper.ts) |
| `navigation` | [navBarConfig](../src/config/navBarConfig.ts) |
| `comments` | [commentConfig](../src/config/commentConfig.ts) |
| `analytics` | [analyticsConfig](../src/config/analyticsConfig.ts) |
| `cover` | [coverImageConfig](../src/config/coverImageConfig.ts) |
| `sidebar` | [sidebarConfig](../src/config/sidebarConfig.ts) |
| `display` | [displaySettingsConfig](../src/config/displaySettingsConfig.ts) |
| `license` | [licenseConfig](../src/config/licenseConfig.ts) |
| `code` | [expressiveCodeConfig](../src/config/expressiveCodeConfig.ts) |
| `mermaid` | [mermaidConfig](../src/config/mermaidConfig.ts) |
| `plantuml` | [plantumlConfig](../src/config/plantumlConfig.ts) |
| `fonts` | [fontConfig](../src/config/fontConfig.ts) |
| `fontsList` | [字体定义列表](../src/config/fontConfig.ts) |

对象按字段递归覆盖，数组整体替换，包括导航链接。空数组可清空列表。布尔值 false 和数字 0 会保留。请给纯数字的账号 ID 加引号。开启评论时填写所选服务的站点标识或服务地址，以免将评论发往示例站点。仅填写可公开信息，密钥使用部署平台的 Secrets。

例如只需更改主色与菜单时，可将文件缩减为：

```yaml
site:
  themeColor: { hue: 215 }
navigation:
  links:
    - { name: 首页, url: / }
    - { name: 归档, url: /archive/ }
```

`site.bangumi`、`site.mal` 和 `site.animeGateway` 控制数据源参数。页面是否启用仍由 `config/site.yaml` 的 `pages` 决定。主题文件不接受重复的站点身份字段。

在生成的工程内，`pnpm build`、`pnpm dev`、`pnpm start` 先检查 YAML 与配置类型，再生成各模块。编译器只在构建环境中运行。使用 `dev-site.mjs` 时，站点侧的 `content`、`public` 等变更会同步进 `.shigure` 并由 Astro HMR 接管；`config/theme.yaml` 变更会重新编译主题模块；其余 `config` 与 `data` 变更会同步并重启开发服务器。

在主题仓库根目录运行 `bash scripts/test-standalone-site.sh` 可验证独立站点构建。
