---
title: "我写的第一个 Agent"
pubDatetime: "2024-11-20T01:22:51+08:00"
description: "用 ReAct 把模型和工具接起来。遇到反复调用、答错还不自知的情况，我给执行过程加了限制和检查。"
slug: "agent-kai-fa-shi-zhan-ji-lu-2024"
legacyPath: "/2024/11/20/agent-kai-fa-shi-zhan-ji-lu-2024/"
tags: ["自动化", "LLM", "Agent", "架构"]
categories: ["AI", "Agent"]
topic: "ai"
recordedOn: "2026-03-18"
retrospective: true
---

2024 年下半年，我动手写了一个 Agent。最想试的是让模型自己选工具，拿到返回值后再决定下一步做什么。

## 第一个版本

模型负责拆任务、选下一步，工具负责执行。记忆里留着前几步的结果，下一轮还要用。

```python
class Agent:
    def __init__(self, llm, tools, memory):
        self.llm = llm
        self.tools = tools
        self.memory = memory

    def run(self, task):
        # 1. 理解任务
        plan = self.planning(task)

        # 2. 执行计划
        for step in plan:
            result = self.execute(step)
            self.memory.add(result)

            # 3. 检查结果，决定下一步
            if not self.check(result):
                plan = self.replan(task, result)

        # 4. 返回最终结果
        return self.memory.get_final()
```

这里有个留在旧代码里的错误。给 `plan` 重新赋值，已经开始的 `for` 循环仍会沿着原来的列表走。真要换计划，可以用待办队列，每次从队首取一步，重排时把还没执行的部分换掉。

## 关键模块

### 1. 工具调用 (Tool Calling)

我用 ReAct 把决定下一步和调用工具放进同一个循环。

```python
def execute(self, step):
    tool_name = step["tool"]
    params = step["params"]

    tool = self.tools.get(tool_name)
    result = tool(**params)

    return {
        "tool": tool_name,
        "result": result,
        "success": True
    }
```

### 2. 记忆系统 (Memory)

这版只把本轮的结果追加到列表里。长期记忆留了字段，归档还没写。

```python
class Memory:
    def __init__(self):
        self.short_term = []  # 当前对话
        self.long_term = []   # 持久化存储

    def add(self, item):
        self.short_term.append(item)
        # 定期归档到 long_term
```

### 3. 反思机制 (Reflection)

每一步跑完，我还让模型评一句，这一步做完了吗？

```python
def check(self, result):
    # 让 LLM 评估结果
    evaluation = self.llm.chat(
        f"任务完成了吗？评估结果：{result}"
    )
    return "完成" in evaluation
```

让模型回答「未完成」，最后一行照样会返回真。现在我会要求它返回一个明确的状态值，只接受约定好的成功状态。遇到能直接核对的任务，比如运行测试，就去看退出码和失败列表。

## 三次改动

最险的一次是工具权限给多了，差点删掉生产数据。我收紧了权限，需要确认的动作停下来等人决定。

另一次，Agent 在同一步里来回打转。我给重试加了次数上限，到时间就终止。任务能正常退出也可能交回一个错误答案，所以最后又补了检查结果的步骤。

## 当时拿它做的事

- 写代码和 code review
- 查资料并整理成笔记
- 自动化部署测试环境
- 定时拉取行业资讯
