---
title: "README 里多了两对括号，git clone 执行失败"
slug: "readme-clone-command"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "MTeam-Genie 改过一次仓库地址。回看那次差异，地址改了，克隆命令里却还夹着 Markdown。"
topic: "tools"
tags: ["Git", "Markdown", "GitHub"]
archivePeriod: "2025-11"
---

翻 [MTeam-Genie 在 2025 年 11 月的一次文档改动](https://github.com/barogram/MTeam-Genie/commit/970f3412d08cc5ba9788ff6310a231d70b098538)，一共改了五行。仓库换了所属账号，徽章、反馈入口和克隆命令都要跟着换。

只看差异里的红字和绿字，很容易漏掉克隆命令前后的方括号。把仓库地址缩短一点，原来的写法相当于这样。

```text
git clone [仓库地址](仓库地址)
```

在段落里，这会显示成一个链接。放进代码块，方括号和圆括号都会原样留下。读者点复制，剪贴板里拿到的就是整行 Markdown。

## 把说明和命令分开

正文里给一个[项目主页](https://github.com/barogram/MTeam-Genie)，让读者先看看项目做什么。下面的命令只留终端需要的字符。

```sh
git clone https://github.com/barogram/MTeam-Genie.git
```

这行用的是现在的仓库地址。回看旧版本时，可以从提交链接找到当时的写法。

## 检查链接还不够

如果只收集页面上的超链接去查 HTTP 状态，代码块里的命令根本进不了检查列表。反过来，只在仓库里搜旧用户名，也看不出代码块里的标记有没有写错。

我会先点 README 里的项目和反馈链接，看最终落在哪个仓库。再从渲染后的代码块里复制命令，检查传给 Git 的地址。只想核对远端能不能读，可以把 `clone` 换成 `ls-remote`，在地址后加上 `HEAD`。返回提交号能说明地址有效，安装和运行还要另外试。

同样的问题也会出现在镜像标签和下载地址上。[试着照 README 从空目录走一遍](/blog/release-from-clean-checkout/)，往往比再读一遍源文件更容易发现它。
