---
title: "在手机上看 OpenClaw 模型列表"
pubDatetime: "2026-04-15T23:01:09+08:00"
description: "去掉 console.table 自带的行号，把 MiniMax 模型列表改成两列，给模型名和说明多留点位置。"
slug: "20260415-openclaw-mo-xing-shu-chu-ge-shi-you-hua-shou-ji-duan-liang-lie-zhan-shi"
legacyPath: "/2026/04/15/20260415-openclaw-mo-xing-shu-chu-ge-shi-you-hua-shou-ji-duan-liang-lie-zhan-shi/"
tags: ["CLI"]
categories: ["工具"]
topic: "tools"
series: "openclaw"
recordedOn: "2026-04-15"
retrospective: false
---

我在手机上看 MiniMax 模型列表时，第一列行号占了不少地方。我只想知道模型叫什么、能用来干什么。

## 原来的输出

之前用的 `console.table`，大概长这样：

```
┌─────────────────────┬──────────────────┐
│       index         │      model       │
├─────────────────────┼──────────────────┤
│          0         │   MiniMax-M2.7   │
│          1         │ MiniMax-M2.5     │
└─────────────────────┴──────────────────┘
```

行号和表格边框已经占掉不少宽度，再加一列说明就容易换行。换成键值对，一屏又放不下几个型号。最后我自己拼了两列，宁愿少对齐几个空格，也想让一条记录占一行。

## 最终效果

```
MiniMax-M2.7            旗舰·自我进化
MiniMax-M2.5            旗舰·高性价比
MiniMax-M2.5-highspeed  同M2.5·速度更快
image-01                图像生成·文生图
```

两列：模型 ID + 说明。说明控制在 10 个字以内，手机上刚好能显示。

## 哪些信息值得留

我去掉了套餐不支持和已经不用的型号。说明起初只留 5 个字，几个相近的型号很难分清，后来放宽到 10 个字。

在手机上用 Termux 远程连过去，扫一眼这两列就够了。要复制模型名或逐项比较参数，还是原来的详细列表方便。
