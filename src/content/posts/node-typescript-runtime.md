---
title: "Node 能跑 .ts 文件了，类型错误谁来查？"
slug: "node-typescript-runtime"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "一个标成 number 的参数收到了字符串。脚本正常退出，12 加 1 却变成了 121。"
topic: "frontend"
tags: ["Node.js", "TypeScript", "测试"]
archivePeriod: "2024-08"
---

把下面几行存成 `count.ts`。看函数签名，一页 12 条记录，再加一条，结果应该是 13。

```ts
function appendOne(count: number) {
  return count + 1;
}

const query = new URLSearchParams("count=12");
console.log(appendOne(query.get("count")));
```

直接运行，控制台打印 `121`。退出码还是 0。

## 命令跑通了，编译器却有意见

[Node.js 22.6.0 的发布说明](https://nodejs.org/en/blog/release/v22.6.0)里有个很准确的词，strip。2024 年 8 月加入的实验选项能剥掉类型标注。对上面这个函数，去掉 `: number` 后，剩下的就是普通 JavaScript。

在这个版本的 Node 上，运行命令是 `node --experimental-strip-types count.ts`。再用项目里的 TypeScript 编译器跑一次 `tsc --noEmit --strict --target es2022 count.ts`，就能看到参数类型不匹配。查询参数读出来可能是字符串，也可能根本没传。类型检查帮我们找到了缺口，却没法决定缺了参数时页面应该怎么显示。

## 在读参数的地方定规则

假设条数允许为零，没传也按零算。传了空串、负数或小数都报错。还得给下一次加一留出安全整数范围。

```ts
function readCount(raw: string | null): number {
  if (raw === null) return 0;
  if (!/^[0-9]+$/.test(raw)) throw new Error("条数应为非负整数");
  const value = Number(raw);
  if (!Number.isSafeInteger(value + 1)) throw new Error("条数太大");
  return value;
}
```

把调用改成 `appendOne(readCount(query.get("count")))`。再跑原来的输入，这次才是 13。

## 我会留哪几个测试

不带查询参数的地址和 `?count=` 得各测一次。它们在地址栏里只差几个字符，前者应该返回默认值，后者得提示输入有误。再补 `?count=0` 和 `?count=12`，加一后应该分别得到 1 和 13。最后试一下 `?count=9007199254740991`。它本身还是安全整数，再加一就越界了。
