---
title: "导入表格时，订单号前面的零去哪儿了？"
slug: "sqlite-strict-import"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "把 000123 写进 SQLite 的两张表，读出来分别是整数 123 和文本 000123。"
topic: "backend"
tags: ["SQLite", "SQL", "数据导入"]
archivePeriod: "2021-11"
---

订单号 `000123` 和 `123` 在源系统里可能是两个编号。导入后界面只剩 `123`，先别急着给显示层加补零规则。得查清楚，数据库里到底还剩几个字符。

[SQLite 3.37.0](https://www.sqlite.org/releaselog/3_37_0.html) 在 2021 年 11 月加入了 STRICT 表。我用同一条记录做个对照，差别就藏在 `ANY` 这一列。

## 同一条 INSERT，读回来不一样

```sql
CREATE TABLE loose (ref ANY);
CREATE TABLE exact (ref ANY) STRICT;
INSERT INTO loose VALUES ('000123');
INSERT INTO exact VALUES ('000123');

SELECT 'loose', typeof(ref), quote(ref) FROM loose
UNION ALL
SELECT 'exact', typeof(ref), quote(ref) FROM exact;
```

| 表 | 存储类型 | quote(ref) |
| --- | --- | --- |
| loose | integer | 123 |
| exact | text | '000123' |

普通表的 `ANY` 列会尝试把看起来像数值的字符串转成数值。STRICT 表的 [ANY 列](https://www.sqlite.org/stricttables.html#the_any_datatype)会保留写入时的类型。两条 INSERT 都加了单引号，只有第二张表把那六个字符原样留了下来。

## 真正存订单号的列，我会选 TEXT

上面用 ANY 是为了看区别。订单号本来就不参加加减，直接声明为 TEXT，导入时也按字符串绑定，读代码的人就知道前面的零有意义。

如果上游用电子表格把编号转成了数字，发来的 CSV 里只剩 `123`，下游就拿不回那三个零了。规定所有编号补足六位，只会让两个不同的编号撞到一起。

排查这类问题，我会用同一条样本对照三处值。用文本编辑器打开原始文件，看解析器交给数据库的参数类型，最后查表里的 `typeof` 和 `quote`。哪两步之间第一次有差别，就先去改那里。
