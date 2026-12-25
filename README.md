# 北纬海狸 · Bevelic

我是 Barogram，做 Java 后端开发。这里是我的技术博客 [bevelic.dev](https://bevelic.dev/) 的源码。

做机构对账时，我碰到过一个很容易说岔的问题。两边加起来都是 300 元，为什么还要逐笔查？[这篇笔记](https://bevelic.dev/blog/file-reconciliation-design/)用两笔交易解释了原因。后来我在银行做基础平台，也写了些关于[告警聚合](https://bevelic.dev/blog/alert-window-and-dedup/)和[网关发布审计](https://bevelic.dev/blog/release-audit-that-can-answer-questions/)的记录。

## 我写的工具

| 项目 | 用途 |
| --- | --- |
| [NeatMac](https://github.com/bevelic/NeatMac) | 检查 Mac 上的应用残留和开发缓存 |
| [PhotoCleaner](https://github.com/bevelic/PhotoCleaner) | 把 iPhone 连拍的照片并排放大，挑出想留的一张 |
| [Java Warden](https://github.com/bevelic/java-warden) | 让编程助手按 Java 项目的约定检查改动、跑测试 |
| [CFDeck](https://github.com/barogram/CFDeck) | 在 iPhone、iPad 和 Mac 上管理 Cloudflare |
| [Lyra](https://github.com/barogram/lyra) | 给本地曲库补歌词、改标签、找重复曲目 |
| [MTeam-Genie](https://github.com/barogram/MTeam-Genie) | 用 Telegram 搜索 M-Team，管理 qBittorrent 任务 |

## 改博客

文章在 [src/content/posts](src/content/posts/)，首页和关于页共用[项目清单](src/data/projects.ts)。本地预览、写作和发布步骤见[维护说明](docs/README.md)。
