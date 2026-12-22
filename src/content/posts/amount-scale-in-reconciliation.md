---
title: "对账文件里的 10.0 和 10.00"
slug: "amount-scale-in-reconciliation"
pubDatetime: "2026-12-22T20:33:09+08:00"
description: "文件按元记，库里按分存。金额相等、格式合规和属于同一笔交易，得分开判断。"
topic: "backend"
tags: ["Java", "金融对账", "BigDecimal"]
archivePeriod: "2018"
series: "reconciliation"
---

2018 年开始做机构文件核对时，对方写一个 1000，我得先问清楚单位。是 1000 元，还是 10 元？把两边的值都读成数字，看上去省事，碰到格式有要求的文件就会丢信息。

拿一条示意记录试试。机构传来 `10.0`，单位是元。业务库里存的是 `1000`，单位是分。接口约定机构金额必须写足两位小数。核对人员该看到什么？

## 少一位小数和少一分钱

这笔钱差了 0 分。可原文少写了一位小数。如果系统只给一个红色的「不一致」，接手的人还得去翻文件，才能知道要找财务查钱，还是找对方改格式。

| 文件原文（元） | 库中金额（分） | 金额核对 | 文件格式 |
| --- | ---: | --- | --- |
| 10.00 | 1000 | 一致 | 通过 |
| 10.0 | 1000 | 一致 | 少一位小数 |
| 10.01 | 1000 | 多 1 分 | 通过 |
| 10.005 | 1000 | 暂不比较 | 超过两位小数 |

最后一行我会先留给规则负责人。程序一旦擅自四舍五入，就替业务方决定了这半分钱怎么处理。

## Java 里有两种相等

```java
import java.math.BigDecimal;

class Amount {
    public static void main(String[] args) {
        BigDecimal file = new BigDecimal("10.0");
        BigDecimal ledger = BigDecimal.valueOf(1000, 2);
        System.out.println(file.equals(ledger));
        System.out.println(file.compareTo(ledger));
        System.out.println(file.movePointRight(2).longValueExact());
    }
}
```

输出依次是 `false`、`0`、`1000`。[BigDecimal 的 equals](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/math/BigDecimal.html#equals(java.lang.Object)) 会比较数值和小数位数。只比金额，用 `compareTo`。换算成分时，`longValueExact()` 遇到非整数或超出范围的值会抛异常，调用方需要记下这行的位置。

还有个容易漏掉的例子。把原文换成 `10.000`，转成整数分仍然成功。光看转换结果，查不出原文多写了一位零。格式检查得留着原始字符串，按文件约定单独做。

## 留给复核的人

我希望差异页至少能点回原文件的行号，看到原文、单位、换算后的金额和命中的规则。金额相同也不能拿金额当交易标识。两笔 10 元的交易，先认清各自的交易号和账期，才能继续做[逐笔核对和文件汇总](/blog/file-reconciliation-design/)。
