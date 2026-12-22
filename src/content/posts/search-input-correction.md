---
title: "搜一个文件名，别让键盘替我改拼写"
slug: "search-input-correction"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "在博客里搜 qmd 和 .lrc，输入框得保留原来的拼写。按回车后马上清空，还能测出一个异步请求的问题。"
topic: "frontend"
tags: ["HTML", "JavaScript", "搜索"]
archivePeriod: "2026-08"
---

英文单词拼错了，输入法替我纠正，我多半会接受。搜 `.lrc` 时就麻烦了。少一个点，多一个空格，都可能让搜索漏掉那篇笔记。

这个博客的[文章搜索](/blog/)会查正文。想找一段操作记录，有时我只记得文件扩展名，或者日志里的一个词。

## 三个开关各管一件事

[Chrome 152 的发布说明](https://developer.chrome.com/release-notes/152)里有一项很小的变化。2026 年 8 月，Chrome 加入了对 HTML 全局属性 `autocorrect` 的支持。我把它和另外两个属性放在一起。

```html
<label for="query">搜标题、标签和正文</label>
<input id="query" name="q" type="search"
       autocorrect="off" autocapitalize="none" spellcheck="false">
```

第一个请键盘别自动纠错，第二个请它别把首字母改成大写，第三个关掉拼写检查。三者都管不到搜索算法。本来就忽略大小写的搜索，输入 QMD 也应该能找到 qmd。

桌面浏览器里查到这三个属性，只能证明页面把提示发出去了。换到手机上，还得用平时的键盘打一遍，特别留心按空格确认候选词的那一下。

## 我还会试一次反悔

打开一个新标签页，调慢网络。搜 `Lyra .lrc`，按回车，趁索引没下载完点清空。现在应该看到全部文章。等几秒，结果页会不会自己又跳回来？

第一次搜索会去取 `search.json`。清空输入框时，前一次请求还可能在路上。这里给每次搜索编个号，清空也算一次。下面只摘出判断先后的部分。

```js
let revision = 0;
async function search(query) {
  const mine = ++revision;
  if (!query.trim()) return showAll();
  const index = await loadIndex();
  if (mine !== revision) return;
  showMatches(index, query);
}
```

把自增那行移到空值判断后面，清空就没法让旧请求失效。慢一步到的响应仍会接管页面。

还有一种结果也得拦。把下载索引的请求改成失败，清空后再让错误返回。搜索框已经空了，下面不该冒出一条「搜索暂时用不了」。所以博客里处理异常的地方也核对了一次编号。
