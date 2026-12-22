---
title: "用 flex-wrap: balance 给五个标签分行"
slug: "balance-tags"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "344 像素宽的容器恰好能放四个标签。换个换行规则，五个标签就能排成上三下二。"
topic: "frontend"
tags: ["CSS", "浏览器"]
archivePeriod: "2026-06"
---

调博客的窄屏样式时，我喜欢把浏览器窗口慢慢往回收。最尴尬的宽度往往在中间。第一行挤得满满当当，第二行单独挂着一个「工具」。

留白是够的。能不能让上面让出一个位置？

## 先让每个标签一样宽

把下面这段存成 HTML。第一行四个标签，每个 80 像素，三个间隔各 8 像素，刚好占满 344 像素。

```html
<style>
  .topics {
    display: flex;
    width: 344px;
    gap: 8px;
    flex-wrap: wrap;
  }
  .topics span {
    flex: 0 0 80px;
    background: #d6ede3;
    color: #123c31;
    text-align: center;
  }
</style>
<div class="topics">
  <span>前端</span><span>后端</span><span>部署</span>
  <span>架构</span><span>工具</span>
</div>
```

现在把宽度改成 343 像素。只差一个像素，第四个标签就下去了。调间距也能把它挤下去，换个屏幕又得重来。

## 保留原来的换行规则，再加一行

[Chrome 150 在 2026 年 6 月加入了 flex-wrap: balance](https://developer.chrome.com/release-notes/150#flex-wrap_balance)。恢复原来的宽度，在同一条规则里这样写。

```css
flex-wrap: wrap;
flex-wrap: balance;
```

我在 Chrome 159 里试了这五个标签。原来第一行到「架构」为止，改完第一行到「部署」，「架构」和「工具」留在下面。不支持第二个值的浏览器会忽略它，仍然能正常换行。

## 真正的标签有长有短

博客里的「AI 与开发工具」比「工具」长得多，后面还跟着文章数。专题页没给标签固定宽度，文字有多长就占多宽。我会再试两件事。放大字号以后，最靠右的链接还能不能完整点到？用 Tab 逐个走过去，顺序和眼睛看到的一不一样？

在[专题页](/topic/)可以直接试。要看两种排法的差别，在开发者工具里临时取消第二条声明就行。
