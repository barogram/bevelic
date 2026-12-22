---
title: "用 ScopedValue 跟踪一次失败的重试"
slug: "scoped-value-request-id"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "用 JDK 25 的 ScopedValue 跑一次嵌套调用。内层抛异常后，外层日志还得写回原来的请求号。"
topic: "backend"
tags: ["Java", "JDK", "日志"]
archivePeriod: "2025-09"
---

查一次网关请求，最怕三条日志看起来连着，实际属于两个请求。把请求号当参数传到底很直观。麻烦在于有些中间方法只负责转交，既不看这个编号，也不写日志。

2025 年 9 月发布的 [JDK 25](https://www.oracle.com/news/announcement/oracle-releases-java-25-2025-09-16/) 里，可以用 [ScopedValue](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/ScopedValue.html) 给一段调用临时绑定一个值。我更关心它什么时候读不到了。

## 先让内层失败

```java
class RequestLog {
    static final ScopedValue<String> ID = ScopedValue.newInstance();

    static void log() {
        System.out.println(ID.orElse("no-request"));
    }

    public static void main(String[] args) {
        log();
        ScopedValue.where(ID, "order-42").run(() -> {
            log();
            try {
                ScopedValue.where(ID, "retry-1").run(() -> {
                    log();
                    throw new IllegalStateException("retry failed");
                });
            } catch (IllegalStateException expected) {
                log();
            }
        });
        log();
    }
}
```

运行 `java RequestLog.java`，五行依次是 `no-request`、`order-42`、`retry-1`、`order-42`、`no-request`。我会在测试里重点核对最后两行。第四行重新打出了订单号。第五行又变成了开头的 `no-request`，请求号没留在外面。

## 日志里到底该用几个编号

例子里故意用同一个键，方便看出覆盖和恢复。真要追踪重试，我会把请求号和尝试编号分开记录。否则搜 `order-42`，恰好会漏掉报错那一次。

如果编号只用在两个相邻的方法里，直接传参数更好读。涉及消息队列又是另一回事。消费者在另一个进程里运行，生产者的调用早就结束了。要让两边日志连得起来，发送消息时就得把请求号带上，消费端读出后再建立自己的绑定。
