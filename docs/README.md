# 北纬海狸 · Bevelic

这是静态 Astro 站点。文章和旧站路由分别维护，不会因为更改标题而改掉文章地址。

## 本地开发

项目使用 `.node-version` 指定的 Node.js 版本。

```sh
npm ci
npm run dev
npm run check
npm run build
npm run preview
```

`src/content/posts/` 放文章，`src/content/pages/` 放关于、友链等独立页面。`src/layouts/`、`src/components/` 和 `src/styles/site.css` 分别维护布局、界面组件和样式。品牌图源在 `static/brand/logo.svg`；更新 SVG 同步更新 favicon 源，再运行 `npm run icons` 重建 PNG。

## 写作

普通文章用 Markdown，文件名用不易变化的短名：

```yaml
---
title: "文章标题"
slug: "stable-slug"
pubDatetime: "2026-12-09T09:00:00+08:00"
description: "说明这篇文章会回答什么问题。"
topic: "backend"
tags: ["Java"]
---
```

正文从二级标题开始，代码围栏注明语言。旧文章有 `legacyPath`，保留它以兼容地址和评论。新文章无需填写。确有复盘背景时用 `experience` 写明项目时段。旧站标注日期与已知的补录日期不一致时，以 `retrospective` 和 `recordedOn` 保存差别，不用旧日期冒充首发时间。

需要用组件时把文件改成 `.mdx`，在 Frontmatter 后导入 `src/components/` 内的组件。参见 `src/content/pages/about.mdx`。新加入的本地图放在 Astro 可导入的资源目录，使用 Astro 的图片组件并提供替代文字。旧图的原地址保留。

## Cloudflare 部署

- 保留现有 GitHub 集成，仓库 `barogram/bevelic`、生产分支 `main`。
- 构建命令 `npm run build`，输出 `public`，仓库根目录构建。使用 `.node-version` 指定的 Node.js；若控制台已有 `NODE_VERSION` 覆盖，值需与文件一致。
- `static/_redirects` 在构建时复制到 `public/_redirects`；对应文章换路径时更新 `src/data/legacy.json` 和规则，运行构建检查。
- 生产域 `bevelic.dev` 当前绑定现有 Worker `bevelic`；Pages 提供独立静态部署和预览。两者使用同一份 `public/`。Worker 的资源目录、原生产域和分支预览配置由 `wrangler.jsonc` 管理。Sitemap、RSS 和 Canonical 使用 `bevelic.dev`。
- Cloudflare 的 `bevelic.com` 区域可为主域配置 DNS 代理记录，再用 Redirect Rules 以 301 跳到 `https://bevelic.dev` 上的同一路径。路径用原请求 URI path，并启用保留查询字符串；如果还要覆盖 `www`，为该主机加代理记录和匹配条件。不要改 MX 或邮件验证记录。
- 评论默认关闭。需要时参考 `.env.example` 重新构建；保留旧地址作为 Twikoo 主键。浏览统计可以在对应实际承载流量的 Cloudflare 项目中启用 Web Analytics。开启后检查页面只有一份统计脚本。

## 回滚

老站 Git 历史和可恢复工作副本保存在本地 Hexo 归档。保留稳定的原提交 SHA，用于 Cloudflare 生产部署回滚和 Git 分支恢复。分支指针变更前核对当前远端提交，避免覆盖迁移期间的新提交。

## 迁移脚本

`scripts/import-hexo.py` 接收旧 Hexo 内容导出的 JSON 和旧仓库路径，生成基础 Markdown、旧地址映射并复制素材。随后可用 `scripts/clean-editorial.py` 重放首轮文案整理。两者用于从旧站重做初始导入；已经上线的文章直接编辑内容文件，避免覆盖后续手工整理。
