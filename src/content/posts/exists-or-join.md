---
title: "同一笔订单，JOIN 查出两行，EXISTS 只查出一行"
slug: "exists-or-join"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "一笔订单有两条成功回执。EXISTS 和 JOIN 都能找到订单，只有一个查询会把它列两次。"
topic: "backend"
tags: ["SQL", "SQLite", "数据库"]
archivePeriod: "2026-01"
---

[SQLite 3.51.2 的更新记录](https://www.sqlite.org/releaselog/3_51_2.html)里提到修复了几处 EXISTS 转 JOIN 的优化问题。看到这条记录，可以拿一张订单表和一张回执表做个小实验。下面比较两种 SQL 自身的含义，不复现那次数据库缺陷。

页面只要列出收到过成功回执的订单。第 7 号订单的回执重发过一次，第 8 号还没成功。

```sql
CREATE TABLE orders(id INTEGER PRIMARY KEY, cents INTEGER NOT NULL);
CREATE TABLE receipt(order_id INTEGER, result TEXT);
INSERT INTO orders VALUES (7, 1200), (8, 900);
INSERT INTO receipt VALUES (7, 'ok'), (7, 'ok'), (8, 'failed');
```

## 两条查询差在哪儿

```sql
SELECT o.id, o.cents FROM orders o
WHERE EXISTS (
  SELECT 1 FROM receipt r
  WHERE r.order_id = o.id AND r.result = 'ok'
);

SELECT o.id, o.cents FROM orders o
JOIN receipt r ON r.order_id = o.id
WHERE r.result = 'ok';
```

第一条返回一行 `(7, 1200)`。第二条返回两行相同的结果，每条成功回执都匹配到了同一笔订单。如果下一步按订单金额求和，12 元就变成了 24 元。

## 为什么不能只给金额去重

再插一笔 9 号订单，金额也是 1200 分，只有一条成功回执。

```sql
INSERT INTO orders VALUES (9, 1200);
INSERT INTO receipt VALUES (9, 'ok');
```

正确合计是 2400 分。直接连表求和得到 3600 分，换成 `SUM(DISTINCT cents)` 又只剩 1200 分。两个金额相同的订单被合并了。

我要列订单，就从订单表出发，用 EXISTS 过滤。要列每一次回执，就让 JOIN 保留那几行，并把回执自己的编号也查出来。要给订单页附上成功次数，可以先按订单号汇总回执，再把每个订单的一行统计结果连回去。

## 给列表页留一个回归样本

把每页条数调成 1，按订单号排序。这样一来，如果查询重复列出了 7 号订单，两条记录正好跨过分页边界。第一、二页应分别看到 7 和 9，8 不出现。顺手核对总条数是 2、合计是 2400 分。只盯着第一页那条正确的订单，根本看不见重复。
