---
title: "Hermes Gateway 重启后，Telegram 机器人不回消息了"
pubDatetime: "2026-04-18T20:56:27+08:00"
description: "服务状态显示正常，日志里却有两个进程在抢同一个 bot token。"
slug: "20260418-hermes-gateway-gu-zhang-pai-cha-yu-chong-qi-zui-jia-shi-jian"
legacyPath: "/2026/04/18/20260418-hermes-gateway-gu-zhang-pai-cha-yu-chong-qi-zui-jia-shi-jian/"
tags: ["DevOps", "Linux", "Hermes"]
categories: ["运维"]
topic: "devops"
recordedOn: "2026-04-18"
retrospective: false
---

重启 Hermes Gateway 后，Telegram 机器人不回消息了。

## 进程还在，消息却收不到

先用 `hermes gateway status` 查看服务状态：

```
✓ 服务已加载（LaunchAgent）
✓ 上次退出码 0（正常退出）
✓ 服务定义与当前安装匹配
```

LaunchAgent 已加载，上次退出码也是 0。再往下翻日志，才看到另一个实例也在用同一个 bot token。

日志里先后出现了两个进程号，16509 和 50479。有一条提示写得很直白，`bot token already in use (PID 50479)`。另外还留着没清理的 shell 脚本和 screen 会话。

## 新进程是怎么启动的

我当时手动停掉旧进程，等两秒，再用 `python -m hermes_cli.main gateway run --replace` 启动。看起来像是给旧实例留够了退出时间，实际漏了两件事。

第一，shell 找到的是 Homebrew 的 Python 3.14。装了 hermes-cli 的是另一个虚拟环境。新进程连模块都没找到，报了 `No module named hermes_cli`。

第二，原来的服务归 launchd 管。我在外面把进程停掉，launchd 又把服务拉了起来。再从别的会话启动一份，就有两个实例想用同一个 token 轮询 Telegram。

## 先确定谁管这个进程

我先查启动脚本里的 PATH，确认它能找到装有 hermes-cli 的环境。由服务管理器托管时，我用当时版本的 `hermes gateway restart`。手动在前台替换实例，才用 `hermes gateway run --replace`。这两条命令选一条就够了。

最后看一遍进程列表，确认只剩预期的实例，再给机器人发一条消息。收到一次回复，日志里也没有新的轮询冲突，我才会关掉终端。
