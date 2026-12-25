# 北纬海狸博客维护说明

博客用 Astro 生成静态页面。推送到 `barogram/bevelic` 的 `main` 分支会触发 Cloudflare 部署。想先看效果，在本机预览即可。

## 在本机打开博客

在仓库根目录运行命令。Node.js 版本以 [`.node-version`](../.node-version) 为准。第一次安装依赖或锁文件有变化时运行 `npm ci`。

```sh
npm ci
npm run dev
```

在浏览器里打开终端打印的本地地址。开发服务器运行时会跟随源码更新。要预览正式构建的结果，先停掉开发服务器，再运行下文的发布前检查。

## 改哪里

| 要改的内容 | 文件 |
| --- | --- |
| 首页和推荐文章 | [src/pages/index.astro](../src/pages/index.astro) |
| 首页和关于页的工具列表 | [src/data/projects.ts](../src/data/projects.ts) |
| 文章、关于页和友链 | [文章目录](../src/content/posts/)和[独立页面目录](../src/content/pages/) |
| 导航、页头和页脚 | [SiteNav.astro](../src/components/SiteNav.astro) 和 [Base.astro](../src/layouts/Base.astro) |
| 全站样式 | [site.css](../src/styles/site.css) |
| 专题和系列名称 | [posts.ts](../src/lib/posts.ts) |

新版视觉与验收方式见[品牌视觉规范](design/brand-refresh.md)。品牌单路径源在 `static/brand/symbol.svg`，页头图标在 `static/brand/logo.svg`。更新时一并修改 `static/brand/favicon.svg`，再运行 `npm run icons` 生成 PNG。新插图放在 Astro 可以导入的资源目录，用图片组件提供替代文字。旧图保留原地址。

## 写一篇文章

在 `src/content/posts/` 新建 Markdown 文件。下面这个例子的地址是 `/blog/stable-slug/`。以后可以改标题，保持 `slug` 不变，读者收藏的链接就还能用。

```yaml
---
title: "文章标题"
slug: "stable-slug"
pubDatetime: "2026-12-09T09:00:00+08:00"
description: "用一两句话说清文里解决了什么问题。"
topic: "backend"
tags: ["Java"]
---
```

页面会用标题生成一级标题，正文从二级标题写起。代码块标明语言。需要嵌入组件时用 MDX，导入方式见[关于页](../src/content/pages/about.mdx)。

- 旧文章的 `legacyPath` 关联原地址和评论。新文章无需填写。
- 回顾项目时，`experience` 记录实际参与的时间和工作。
- 新写的回顾文章用实际写作时间填写 `pubDatetime`，另填 `archivePeriod: "2025-09"` 或 `archivePeriod: "2018"`。归档和搜索按回顾时间展示。首页的「最近写的文章」和 RSS 用实际日期。只有年份时不补月份。
- 旧笔记后来才补写时，保留原归档日期，设 `retrospective: true`，用 `recordedOn` 记下能查到的最早入库日期。
- 确实需要换地址时，同时检查 [legacy.json](../src/data/legacy.json) 和 [重定向规则](../static/_redirects)。构建会把规则复制到 `public/_redirects`。

## 发布前检查

```sh
npm run check
npm run build
npm run preview
```

`check` 检查 Astro 和类型错误。`build` 生成 `public/`，随后运行 [verify-build.mjs](../scripts/verify-build.mjs)，核对旧地址、站内链接、搜索索引、RSS 和站点地图。预览时从首页点进改过的页面，试一下手机宽度和深色主题。提交前检查差异，别把无关文件一起推上去。

## 构建依赖

`package.json` 中的 `overrides` 固定了 Astro 使用的 SVG 选择器和 YAML 语言服务依赖。更新 Astro、SVGO 或语言服务时，先试移除对应的临时锁定，重新执行 `npm ci`、`npm ls`、`npm audit`、类型检查和构建，并对比静态输出与品牌 SVG。当前是 `css-select` 7 配合它声明的 `domutils` 4。单独把 6.x 的 `domutils` 改为 4.x 会破坏默认适配器。

## 上线后看哪里

博客的生产地址是 [bevelic.dev](https://bevelic.dev/)，由 Worker `bevelic` 提供服务。Pages 有独立的静态预览。两边都从仓库根目录运行 `npm run build`，读取 `public/`。如果控制台设置了 `NODE_VERSION`，核对它与 `.node-version` 是否一致。

检查 GitHub 上这次提交的 Pages 和 Worker 构建结果，再打开生产地址验证。自定义域名和资源路由见 [wrangler.jsonc](../wrangler.jsonc)。RSS、站点地图和规范链接都用 `bevelic.dev`。

品牌官网 [bevelic.com](https://bevelic.com/) 单独部署。两个域名之间不做整站跳转。

评论默认关闭。要启用时参考 `.env.example` 配置后重新构建，Twikoo 继续使用旧文章地址作为主键。统计脚本只在实际承载流量的 Cloudflare 项目中启用，打开页面检查是否重复加载。

## 回滚和旧站迁移

本机没有旧站的 Hexo 恢复副本。回滚前先查远端保留的版本，记下当前生产提交和上一个可用提交的 SHA。恢复部署后再核对 Git 分支和新提交，避免覆盖别人的工作。

日常修订直接改文章。只有从旧站重新导入时才用 `scripts/import-hexo.py` 和 `scripts/clean-editorial.py`。前者读取 Hexo 导出的 JSON 和旧仓库路径，生成 Markdown、映射旧地址并复制素材。后者重放最早一轮文案整理，在现有文章上重跑会覆盖手工修改。
