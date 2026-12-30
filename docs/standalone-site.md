# 独立站点构建

站点根目录维护自己的文件，主题可作为 Git 子模块放在 `themes/shigure`。已有 Shigure 工程仍可直接执行 `pnpm build`。以下命令在独立站点根目录运行，需要 Git、Node 24 和 pnpm。

第一次添加主题时执行 `git submodule add -b dev https://github.com/Skyline-Gazer/Shigure.git themes/shigure`，提交子模块指针。后续检出执行 `git submodule update --init themes/shigure`，使用站点锁定的版本。

- 复制主题的 `config/site.yaml`、`config/profile.yaml` 到站点同名位置，修改站点名称、语言和个人资料。配置按文件替换，不合并 YAML 字段。
- 在 `content/posts/` 放文章，在 `content/spec/about.md` 写关于页。启用友链时另建 `content/spec/friends.md`。项目放在 `content/projects/`，允许为空。主题示例内容不会进入站点。
- 在站点 `data/article-stable-ids.yaml` 中登记每个文章组的稳定 UUID。迁移时保留旧 ID，同组译文共用。新建时可用 `node -p "crypto.randomUUID()"` 生成一次并提交，构建不会代写。例：

  ```yaml
  groups:
    standalone: 5c28a7f8-02cc-4bd9-a0d1-dac783829002
  ```

- 静态资源放在 `public/`，同名文件覆盖主题资源。文章相对路径资源随文章目录复制。
- 将 `.shigure/` 加入站点的 .gitignore。需要 Workers 时在站点根目录提供自己的 `wrangler.jsonc`，自行配置 Worker 名称、R2 绑定和定时任务。

```sh
node themes/shigure/scripts/prepare-site.mjs .
cd .shigure
pnpm install --frozen-lockfile
SITE_URL=https://garden.example pnpm build
```

输出在 `.shigure/dist/`。构建前请换成自己的正式地址。可在生成目录里运行 `pnpm dev` 预览。它是一次性副本，修改原始文件后需重新生成。已有输出目录时命令会停止，确认没有需保留的改动后再移走旧目录。不要在生成目录里维护文章。

升级时在主题子模块检出目标提交，重新构建，确认后提交新指针。站点可以回退指针。当前未开放 `src/config/*.ts` 覆盖，也不会自动迁移 CMS 配置或发布到云端。

在主题仓库根目录运行 `bash scripts/test-standalone-site.sh` 可验证独立站点构建。
