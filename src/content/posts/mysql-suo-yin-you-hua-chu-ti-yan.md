---
title: "一条跑了 30 秒还没查完的 MySQL 语句"
pubDatetime: "2020-06-08T01:12:44+08:00"
description: "给百万行的 orders 表加上索引，再看 EXPLAIN，预估扫描行数从 100 万降到了 15。"
slug: "mysql-suo-yin-you-hua-chu-ti-yan"
legacyPath: "/2020/06/08/mysql-suo-yin-you-hua-chu-ti-yan/"
tags: ["MySQL", "索引", "性能优化"]
categories: ["数据库", "MySQL"]
topic: "backend"
recordedOn: "2026-03-18"
retrospective: true
---

2020 年 6 月，我在一张有 100 万行的订单表里查某个用户的已付款订单。等了 30 秒也没出结果。

```sql
SELECT * FROM orders
WHERE user_id = 123
  AND status = 'paid'
  AND created_at > '2020-01-01';
```

## 看执行计划

一开始我怀疑是网络问题。`ping` 没看出异常，就回头查这条 SQL 的执行计划。

```sql
EXPLAIN SELECT * FROM orders
WHERE user_id = 123
  AND status = 'paid'
  AND created_at > '2020-01-01';
```

`type: ALL`，`rows: 1000000`。优化器打算扫全表，预估要读 100 万行。

## 加完索引，再看一次 EXPLAIN

加索引：

```sql
CREATE INDEX idx_user_status_time ON orders(user_id, status, created_at);
```

再跑一次：

```sql
EXPLAIN SELECT * FROM orders
WHERE user_id = 123
  AND status = 'paid'
  AND created_at > '2020-01-01';
```

这次 type: ref，rows: 15

0.01 秒出结果。

## 这条查询能用哪些索引

### 什么时候加索引

- WHERE 条件中经常出现的列
- JOIN 的关联列
- 排序 ORDER BY 的列
- 覆盖索引：查询的列正好在索引中

### 索引类型

- **主键索引**：唯一且非空
- **唯一索引**：唯一但允许空
- **普通索引**：普通列
- **复合索引**：多列组合

### 复合索引最左前缀

```sql
CREATE INDEX idx_a_b_c ON table(a, b, c);
```

这个索引可以用于：
- WHERE a = xxx
- WHERE a = xxx AND b = xxx
- WHERE a = xxx AND b = xxx AND c = xxx

但不能用于：
- WHERE b = xxx
- WHERE c = xxx

### 什么时候索引失效

- LIKE '%xxx%'
- OR 导致索引失效
- 函数作用于索引列
- 数据类型隐式转换

## 后续优化

### 1. 覆盖索引

```sql
CREATE INDEX idx_user_status_time ON orders(user_id, status, created_at)
  INCLUDING (order_id, amount, customer_name);
```

查询不需要回表。

### 2. 慢查询日志

开启慢查询日志：

```sql
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 1;
```

定期分析慢查询，优化索引。

### 3. 分表

数据量太大，考虑分库分表：

- 水平分表：按时间、按用户ID
- 垂直分表：按业务拆分

## 加完索引还要看什么

我现在会从慢查询日志里挑一条实际跑得慢的 SQL，先看 EXPLAIN，再决定加什么索引。每多一条索引都得占空间，写入时也要维护。改完还得看执行计划，确认查询确实用上了它。
