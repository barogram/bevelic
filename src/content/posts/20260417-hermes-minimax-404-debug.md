---
title: "Hermes 自检报 404，MiniMax 却能正常调用"
pubDatetime: "2026-04-17T21:30:00+08:00"
description: "翻到 doctor.py 才发现，自检和我用的 Coding Plan 走了两个不同的接口。"
slug: "20260417-hermes-minimax-404-debug"
legacyPath: "/2026/04/17/20260417-hermes-minimax-404-debug/"
tags: ["OpenClaw", "Hermes", "Debug"]
categories: ["运维"]
topic: "devops"
recordedOn: "2026-04-17"
retrospective: false
---

## 背景

Hermes 的自检对 MiniMax 报了一个 404：

```
⚠️ MiniMax (China) (HTTP 404)
```

我先确认自检和实际调用是不是打到了同一个接口。

## 排查过程

我在当时版本的 `doctor.py` 第 813 行找到了自检用的地址。

```python
("MiniMax (China)", ("MINIMAX_CN_API_KEY",),
 "https://api.minimaxi.com/v1/models",   # ← 问题在这里
 "MINIMAX_CN_BASE_URL", True),
```

自检拿 `MINIMAX_CN_API_KEY` 请求 `/v1/models`。我的 Coding Plan 实际用的是 `minimax-cn`，请求发往 `https://api.minimaxi.com/anthropic/v1`。一个地址返回 404，另一个照常工作。

## 两个环境变量

当时的 doctor 用 `MINIMAX_API_KEY` 检查国际版，用 `MINIMAX_CN_API_KEY` 检查中国版。清空国际版的变量只能改变对应的检查，解释不了中国版的 404。

我当时用的是 OpenClaw 和 Hermes，接的是 MiniMax 中国版 Coding Plan。遇到相同的 404，可以先把自检请求和实际调用的地址放在一起比一比。
