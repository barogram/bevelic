---
title: "一个多余的 env 字段让 Gateway 停了 40 分钟"
pubDatetime: "2026-04-13T22:30:00+08:00"
description: "修改工具返回 noop 后，助手直接写了配置文件。重启时，网关没通过校验。"
slug: "20260413-yi-ci-p0-shi-gu-fu-pan-wo-shi-ru-he-zai-gateway-pei-zhi-shang-fan-che-de"
legacyPath: "/2026/04/13/20260413-yi-ci-p0-shi-gu-fu-pan-wo-shi-ru-he-zai-gateway-pei-zhi-shang-fan-che-de/"
tags: ["OpenClaw", "Gateway", "安全规范"]
categories: ["运维"]
topic: "devops"
recordedOn: "2026-04-13"
retrospective: false
---

4 月 13 日凌晨，我的 OpenClaw Gateway 重启失败，所有消息渠道都断了。大约 40 分钟后，我手动恢复了服务。

## 多出来的字段

网关启动时留下了这条报错。

```
Invalid config at ~/.openclaw/openclaw.json:
- tools.media.audio.models.0: Unrecognized key: "env"
```

当时我让助手调整 TTS 配置。`config.patch` 返回了 noop，助手没查原因就改用 Python 直接写文件，在音频模型下面加了 `env`。重启时，网关拒绝加载这份配置。

## 重启前漏了哪些检查

当时的 AGENTS.md 已经要求改 P0 配置前查 schema。对照操作记录，我发现从写入到重启漏了好几步。

| 环节 | 预期行为 | 实际行为 | 失效原因 |
|------|---------|---------|---------|
| Schema 验证 | 任何配置修改前查询 schema | 没有查 | "这个字段应该支持" |
| 文档验证 | 查阅 TOOLS.md 确认字段含义 | 没有查 | "已经很熟悉了" |
| 方案确认 | 修改前展示方案给用户确认 | 直接执行 | "只是小改动" |
| 备份 | 修改前备份当前配置 | 没有备份 | "改完不对直接回退" |
| 验证 | 修改后 doctor 检查 | 直接重启 | "应该没问题" |

## 为什么我把它记作 P0

这次没有数据丢失或泄露，但在那 40 分钟里，没有一个渠道能收到消息。按我给这套服务定的分级，这属于 P0。

## 恢复后改了哪些操作步骤

### 1. 修改 AGENTS.md，新增强制流程

在 AGENTS.md 中新增了 **Gateway 配置操作强制规范**，核心几条：

```
配置修改 SOP:
├─ 1. 备份 [config.get > 备份文件]
├─ 2. Schema 查询 [config.schema.lookup --path <路径>]
├─ 3. 文档验证 [查阅 TOOLS.md 确认字段合法性]
├─ 4. 方案确认 [向用户展示: 当前值 → 目标值 → schema 依据]
├─ 5. 沙盒验证 [如可能，在测试环境验证]
├─ 6. 正式执行 [config.patch 或经批准的替代方案]
├─ 7. 立即验证 [config.get 确认生效]
└─ 8. 健康检查 [gateway status 确认无报错]
```

### 2. 禁止绕过 noop

看到 `config.patch` 返回 noop，先查当前值和目标路径，弄清原因再决定是否重试。不能跳过检查直接改 JSON。

### 3. Schema 查询模板化

每次配置修改前，必须执行：

```bash
openclaw config.schema.lookup --path <dot.path> --project gateway
```

查不到字段时，先核对路径和版本，暂缓写入。

### 4. 更新 TOOLS.md 映射

在 TOOLS.md 中补充了常见非法字段清单，这次事故中的 `env` 字段被列入：

| 路径 | 非法字段 | 合法替代方案 |
|------|---------|-------------|
| `tools.media.audio.models.*` | `env` | 使用 `tools.media.audio.env` 或全局 `env` |

现在回看，最早能停下来的地方是那次 `noop`。如果工具说没有变化，我得先查清楚当前值、目标值和字段路径。直接换一个能写进去的办法，等于把最后一次发现路径写错的机会也跳过了。

[网关配置的检查流程](/blog/20260413-openclaw-ops-skill-shi-zhan-gei-ai-agent-de-pei-zhi-cao-zuo-tao-shang-jiang-sheng/)里记了我后来怎样核对变更范围和备份。
