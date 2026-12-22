---
title: "用 SQLite 存博客评论"
pubDatetime: "2024-12-03T20:15:00+08:00"
description: "试了 WAL、JSON 和 FTS5，看看一个数据库文件能不能满足读写和全文搜索的需要。"
slug: "sqlite-ju-ran-ke-yi-zhe-me-yong-2024-nian-de-xin-ren-shi"
legacyPath: "/2024/12/03/sqlite-ju-ran-ke-yi-zhe-me-yong-2024-nian-de-xin-ren-shi/"
tags: ["SQLite", "数据库", "轻量级", "SQL"]
categories: ["数据库", "后端"]
topic: "backend"
recordedOn: "2026-03-19"
retrospective: true
---

以前我只在小工具和测试里用 SQLite。2024 年做个人项目时，我重新翻了它的文档。评论有人在写，另一个人正好打开文章，这时读请求要不要等？

## 写评论的时候还能读吗

我以前一直担心写入会卡住读取。后来才知道，SQLite 早在 2010 年就引入了 WAL（Write-Ahead Logging）。

```sql
-- 开启 WAL 模式
PRAGMA journal_mode=WAL;

-- 之后读写就可以并发了
PRAGMA synchronous=NORMAL;
```

开启 WAL 后，写入先落到单独的日志里，读者可以继续看自己那份快照。多个写入之间仍然需要排队。具体限制见 [SQLite 的 WAL 文档](https://sqlite.org/wal.html#concurrency)。

## JSON 支持比我想象的好用

SQLite 3.38（2022年发布）加入了完整的 JSON 支持，函数库还挺全的。

```sql
-- 存一个 JSON 字段，直接按字段查
CREATE TABLE events (
    id INTEGER PRIMARY KEY,
    name TEXT,
    meta TEXT -- 存 JSON 字符串
);

-- 按 JSON 里的字段查询
SELECT * FROM events
WHERE json_extract(meta, '$.type') = 'click'
  AND json_extract(meta, '$.region') = '华东';

-- 更新 JSON 字段里的某个值
UPDATE events
SET meta = json_set(meta, '$.status', 'processed')
WHERE id = 1;
```

以前这种需求要么拆表，要么把 MySQL 的 JSON 函数搬过来。SQLite 这套操作很顺手，配合 `json_each()` 还能做数组展开。

## 用 FTS5 搜全文

SQLite 的 FTS5（Full-Text Search 5）我之前试过，太难用就没继续。今年重新看了一下，发现已经相当成熟了。

```sql
-- 创建全文搜索虚拟表
CREATE VIRTUAL TABLE articles_fts USING fts5(
    title,
    content,
    content='articles',
    content_rowid='id'
);

-- 插入数据的时候同步
INSERT INTO articles_fts(rowid, title, content)
SELECT id, title, content FROM articles;

-- 搜索，支持布尔运算
SELECT a.*, bm25(articles_fts) as rank
FROM articles_fts f
JOIN articles a ON a.id = f.rowid
WHERE articles_fts MATCH '"深度学习" AND "优化" NOT "训练"'
ORDER BY rank
LIMIT 20;
```

支持中文分词需要额外配一下 `icu`，但配置好了之后搜索质量很可以。我给博客加站内搜索就是用这个方案，响应速度快得离谱。

## 性能优化几个关键点

说 SQLite 慢的，大概率是没配好。以下几点搞清楚，性能能翻几倍。

**`PRAGMA cache_size`**：默认 2MB，改大点效果显著。

```sql
PRAGMA cache_size = -64000;  -- 64MB，负数表示 KB
```

**`PRAGMA temp_store = MEMORY`**：临时表和排序全部放内存。

```sql
PRAGMA temp_store = MEMORY;
PRAGMA mmap_size = 268435456;  -- 256MB 内存映射
```

**建索引**：这个不用多说，但 SQLite 有个坑——索引在 WAL 模式下的表现和默认模式不一样。`REINDEX` 定期跑一下能让查询保持稳定。

## 当时的评论系统有多大

我的个人博客评论系统，之前用 MongoDB Atlas，后来切到了 SQLite + Cloudflare D1。怎么说呢——

- 查询响应从平均 80ms 降到了 5ms 以内
- 数据库文件只有 12MB，备份就是复制一个文件
- 使用托管服务后，我不用自己维护连接池

这是我当时那套评论系统的结果。D1 由 Cloudflare 托管，和本机直接打开一个 SQLite 文件的运行环境不同。换个项目，我会先看有多少请求要同时写，再决定用哪个数据库。
