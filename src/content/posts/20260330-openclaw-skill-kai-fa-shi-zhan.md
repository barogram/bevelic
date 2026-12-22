---
title: "我怎么写一个 OpenClaw Skill"
pubDatetime: "2026-03-30T19:36:52+08:00"
description: "我把操作顺序写进 SKILL.md，参数交给脚本处理。发布之前，先在本机装一次，看看哪一步会卡住。"
slug: "20260330-openclaw-skill-kai-fa-shi-zhan"
legacyPath: "/2026/03/30/20260330-openclaw-skill-kai-fa-shi-zhan/"
tags: ["CLI"]
categories: ["工具"]
topic: "tools"
series: "openclaw"
recordedOn: "2026-03-30"
retrospective: false
---

每次让 OpenClaw 做同一件事，我都得重新交代怎么用 `exec`、`message` 和 `sessions_history`。重复了几次，我把这套步骤写进了 `SKILL.md`。

模型读到这份说明，按任务调用 `read`、`write` 等工具。遇到必须严格拼对的参数，我把格式写进脚本，让模型只填值。

## 目录结构

一个 Skill 至少需要：

```
my-skill/
└── SKILL.md          # 核心定义，必须
```

但更完整的结构是这样的：

```
my-skill/
├── SKILL.md           # 核心定义
├── _meta.json          # 元数据（Name、版本、依赖）
├── references/         # 参考文档
│   └── guide.md
└── scripts/            # 执行脚本
    ├── helper.py
    └── utils.sh
```

例如只想调整执行顺序，就改 `SKILL.md`。参数拼错了，再去查 `scripts/` 里的实现。

## SKILL.md 怎么写

SKILL.md 分为两部分：**YAML Frontmatter** 和 **Markdown 正文**。

```yaml
---
name: my-skill
description: 简短描述这个 Skill 做什么，LLM 用这个判断是否匹配当前任务
user-invocable: true   # true = 注册为 slash 命令
metadata:
  openclaw:
    requires:
      bins: ["python3", "git"]   # 需要的二进制工具
      env: ["API_KEY"]           # 需要的环境变量
---
```

正文里定义工作流程，用编号列表说清楚每一步。要注意的是：指令要具体，但不要过度细节——LLM 需要知道做什么，但不需要知道怎么实现每个细节点。

```markdown
## 工作流程

1. 读取配置文件 `config.json`
2. 解析用户输入，提取关键参数
3. 调用 `scripts/validate.py` 验证参数合法性
4. 执行核心逻辑
5. 返回结果给用户
```

## 哪些事交给脚本

### 标题由模型写，参数由脚本拼

以生成带日期的文件名为例——让 LLM 输出标准化的日期格式容易出错，换行符、大小写、路径分隔符都可能出现偏差。

正确做法是：LLM 生成标题和关键参数，脚本负责按规范拼接出正确格式。

```bash
# LLM 只需要生成这些
python3 scripts/create_file.py "标题" --param value

# 脚本内部处理所有格式细节
filename = f"{date}_{slugify(title)}.md"
```

这样 LLM 的 Token 消耗可控，文件操作的正确性由 Python 保证。

### 每种操作单独写一个脚本

一个 Skill 里可能出现多种操作：读文件、执行命令、调用 API、发送消息。每种操作对应的工具不同，混在一起会导致 SKILL.md 变得复杂且难维护。

我的习惯是按操作类型拆分成独立脚本，SKILL.md 只负责调用链：

```
scripts/
├── parse_input.py      # 解析用户输入
├── fetch_data.py       # 获取外部数据
├── format_output.py    # 格式化结果
└── notify.py           # 发送通知
```

SKILL.md 里就是简单的步骤 1-2-3-4，具体逻辑在脚本里。

### 出错后看哪份日志

Skill 执行过程中如果出错，最怕的就是不知道哪一步出了问题。OpenClaw 的 exec 工具会返回 stdout 和 exit code，但只靠这些调试不够。

我在每个关键步骤加了日志输出：

```python
import logging
logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger(__name__)

logger.info(f"Step 2: Fetching data from {url}")
```

这样执行失败时可以从日志里精确还原到哪一步出了问题，而不需要重新跑一遍来复现。

## 发布与安装

Skill 开发完成后面临两个选择：本地安装还是发布到市场。

**本地安装**适合内部使用、不想公开的 Skill：

```bash
# 放到 OpenClaw 的 skills 目录
cp -r my-skill ~/.openclaw/skills/

# 或者放在 workspace 内，只在当前项目生效
mkdir -p ~/project/skills/
cp -r my-skill ~/project/skills/
```

OpenClaw 启动时会自动扫描这些路径，注册到 skill 索引里。

**发布到 ClawHub** 适合想复用在多个项目、或者分享给别人的情况：

```bash
# 安装 clawhub CLI
npm install -g clawhub

# 发布
clawhub publish ./my-skill/
```

发布时需要 GitHub OAuth 认证，账户必须注册满一周。发布后 Skill 会有一个全局唯一的 ID，其他人可以：

```bash
# 安装别人发布的 Skill
clawhub install username/my-skill

# 更新到新版本
clawhub update my-skill
```

版本管理用的是语义化版本（semver），变更日志会显示在 Skill 页面。

## 调试技巧

Skill 跑不起来是常有的事，几个我常用的调试方法：

**工具权限检查**——如果 Skill 里用了 exec 但没反应，先确认 openclaw.json 里的工具策略没有禁用 exec：

```bash
openclaw config get tools.exec.policy
```

**依赖检查**——用 `--verbose` 看 Skill 加载时的完整输出：

```bash
openclaw skills list --verbose
```

调试时我把日志放在单独的目录里，执行一次就能看到最后几行。

```bash
tail -f /tmp/my-skill/*.log
```

## 换台机器还要检查什么

当时我得自己管 Skill 之间的依赖。如果 A 要用 B，安装前就得先确认 B 已经在机器上。

另外，SKILL.md 的调试基本靠试错——没有本地预览环境，改完要重启 OpenClaw 才能验证。写了一个简单的热重载脚本，但还不完善。
