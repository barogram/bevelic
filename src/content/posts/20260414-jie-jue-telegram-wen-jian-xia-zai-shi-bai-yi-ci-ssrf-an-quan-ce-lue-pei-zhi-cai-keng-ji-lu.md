---
title: "Telegram 消息收得到，附件却下不来"
pubDatetime: "2026-04-14T22:25:49+08:00"
description: "Gateway 日志里有一条出站策略的拦截记录。沿着附件请求查，能少绕不少路。"
slug: "20260414-jie-jue-telegram-wen-jian-xia-zai-shi-bai-yi-ci-ssrf-an-quan-ce-lue-pei-zhi-cai-keng-ji-lu"
legacyPath: "/2026/04/14/20260414-jie-jue-telegram-wen-jian-xia-zai-shi-bai-yi-ci-ssrf-an-quan-ce-lue-pei-zhi-cai-keng-ji-lu/"
tags: ["Linux"]
categories: ["运维"]
topic: "devops"
recordedOn: "2026-04-14"
retrospective: false
---

Telegram 文字消息照常收到，点开附件却下载失败。翻 Gateway 日志才看到，服务已经发起了下载请求，出站策略把它拦了下来。

## 怎么区分网络和策略问题

我先确认机器人收到了消息，再查服务向哪个地址请求附件。既然日志已经记下拦截原因，就按顺序核对 Telegram 接口域名、实际目标、DNS 解析和代理设置。反复重启看不出是哪一步出了问题。

## 怎么验收修复

拿一个已知合法的附件重试，确认能下载，也检查原有的出站限制是否仍然生效。如果走了代理，还要比对本机和部署环境的 DNS 解析结果。
