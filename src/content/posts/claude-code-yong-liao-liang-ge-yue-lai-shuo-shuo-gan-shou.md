---
title: "初试 Claude Code：哪些活适合交给它"
pubDatetime: "2025-03-12T21:30:00+08:00"
description: "写到一半补几行代码，和跨文件改一个功能，我用的是两套工具。"
slug: "claude-code-yong-liao-liang-ge-yue-lai-shuo-shuo-gan-shou"
legacyPath: "/2025/03/12/claude-code-yong-liao-liang-ge-yue-lai-shuo-shuo-gan-shou/"
tags: ["Agent", "Claude", "Claude Code", "AI编程"]
categories: ["AI", "编程工具"]
topic: "ai"
series: "ai-workflow"
note: "早期试用笔记。Claude Code 于 2025 年 2 月 24 日公开预览，本文讨论的是预览期的使用方式。"
recordedOn: "2026-03-19"
retrospective: true
---

我试 Claude Code 的时候，还在用 Copilot 写补全。偶尔光标都移到下一行了，建议才弹出来。刚好手上有重构和补测试的活，我就想看看，把整件事交给 Claude Code 会怎么样。

从等编辑器补全，到先把要改的内容说清楚，我大概适应了两周。

## 重构订单处理代码

以前碰到多层条件分支，我通常一行行改，或者用 IDE 批量替换。比如这一段，订单类型和支付方式全挤在了一起。

```python
# 之前的状态，大量 if-else 嵌套
def process_order(order):
    if order.type == 'normal':
        if order.payment == 'card':
            # ... 200行嵌套逻辑
            pass
        elif order.payment == 'alipay':
            pass
    elif order.type == 'vip':
        # 又一套嵌套
        pass
```

我让 Claude Code 用工厂模式把支付逻辑分出去。先看它给的方案，确认后再一点点迁移旧代码。以前我自己做这类重构，至少得留出半天。

## 补测试时，先看优惠券

我拿下面这个折扣函数让它列测试。折扣一共两层，会员价算完，还能再用一次券。

```python
# 扔给 Claude: "给这个函数写完整测试，要覆盖边界情况"
def calculate_discount(price: float, level: str, coupon_code: str = None) -> float:
    """计算折后价格"""
    base_discount = {'silver': 0.9, 'gold': 0.8, 'platinum': 0.7}.get(level, 1.0)
    final = price * base_discount

    if coupon_code and len(coupon_code) == 8:
        final *= 0.95

    return max(final, 0)
```

它列出了零元订单、未知会员等级和格式不对的券。我更想留下一条具体的例子。原价 100 元，金卡打八折，再用券打九五折，最后是 76 元。

把券码换成八个空格呢？照这段代码算，还是 76 元。测试能把现在的行为写下来，空格算不算一张有效的券，得回头问业务方。

## 找不到的工具类

有好几次它在代码里引用了一个工具类，我翻遍项目也没找到。后来碰到它新加的引用，我会先跳到定义看一眼。再长的解释也省不了这一下。

一个会话里谈的模块多了，前面刚说好的约定，后面它又会忘。我就按模块分开聊。

## 后来两种工具都留了下来

写到一半，补个函数、接着写几行，我还是用 Copilot。碰到跨文件重构或者给一段业务逻辑补测试，我更愿意花点时间跟 Claude Code 讲清楚上下文。
