---
title: "OpenClaw 搜不到记忆，问题出在插件名"
pubDatetime: "2026-04-10T21:35:35+08:00"
description: "照着警告改完白名单，提示消失了，memory_search 还是空的。我把功能名当成了插件 ID。"
slug: "20260410-openclaw-memory-search-hui-fu-shi-lu-plugin-id-bu-shi-ni-xiang-de-na-ge"
legacyPath: "/2026/04/10/20260410-openclaw-memory-search-hui-fu-shi-lu-plugin-id-bu-shi-ni-xiang-de-na-ge/"
tags: ["LLM"]
categories: ["AI"]
topic: "ai"
series: "openclaw"
recordedOn: "2026-04-10"
retrospective: false
---

有天下午，`memory_search` 突然什么也搜不到了。接口没报错，模型名和 Ollama 服务也正常。翻到日志里这条警告，我以为找到原因了。

```
plugins.allow excludes "embedding". Add "embedding" to plugins.allow
```

我照着提示把 `embedding` 加进 `plugins.allow`，重启后警告消失了。再搜，结果还是空的。

## 白名单要填插件 ID

在我这套配置里，`embedding` 是功能名，提供它的插件叫 `ollama`。下面只摘出这一项。改自己的配置时，保留原来还在用的插件。

```json
{
  "plugins": {
    "allow": ["ollama"]
  }
}
```

重启后，memory-core 加载成功，日志里出现了 `vector ready`。这次再搜，终于有结果了。

后来我在 AGENTS.md 里补了一条，改配置前先用 `config.schema.lookup` 查字段和允许的值。

## 怎么验证修复

先用 `openclaw doctor --non-interactive` 查插件。这次输出 0 errors，50 个插件正常加载。

还得找一条确实存过的笔记，挑其中一个少见的词，交给 `memory_search` 再搜一次。看返回的原文是不是那一段。随便输个词，结果为空，你也说不准是检索坏了，还是压根没写过。
