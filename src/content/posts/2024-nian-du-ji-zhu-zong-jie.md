---
title: "2024 年的项目笔记"
pubDatetime: "2024-12-25T01:05:17+08:00"
description: "从 Vue 换到 React 和 Next.js，给公司做知识库问答，自己也写了个能调用工具的 Agent。"
slug: "2024-nian-du-ji-zhu-zong-jie"
legacyPath: "/2024/12/25/2024-nian-du-ji-zhu-zong-jie/"
tags: ["年度总结", "AI", "技术"]
categories: ["总结"]
topic: "ai"
recordedOn: "2026-03-18"
retrospective: true
---

2024 年我花了不少时间给公司做知识库问答。最初的准确率是 60%，后来到了 85%。这是当时项目里记下来的数字。具体到一道答错的题，我还得翻出模型读到的那几段原文，看看是哪一步出了岔子。

## 公司的问答系统和小程序

文档进来后，程序先提取文字、切成小段，再做向量检索。前端看起来只有一段对话，背后要分别调检索和提示词。分块、重排和混合检索的尝试，我记在了[知识库问答笔记](/blog/rag-xi-tong-da-jian-quan-guo-cheng-2023/)里。

公司还有个内部工具小程序，我做了用户认证、数据看板和消息推送。

## 自己写的 Agent

我把几个模型接到一起，给它们配上工具和记忆，又加了检查结果的步骤。那时我拿它写代码、查资料，也试着让它做自动部署。最费心的是工具调完以后，怎么判断任务到哪一步可以停。具体实现放在[这篇开发记录](/blog/agent-kai-fa-shi-zhan-ji-lu-2024/)里。

## 这一年换了哪些工具

前端从 Vue 换成了 React 和 Next.js。我用上了 Next.js 14 的 App Router、Server Components 和 Tailwind CSS，也花时间看 React 18 的并发特性。

后端还是以 Python 为主，写接口越来越喜欢用 FastAPI。开始用 Go 拆服务后，通信协议、分布式事务和熔断限流都得放回具体的调用里考虑。部署继续用 Docker，改了几处 CI/CD 流程，Kubernetes 还在学。

那年我也开始[在本机跑模型](/blog/si-you-hua-bu-shu-llm-de-yi-xie-jing-yan/)。以前选模型，先看它答得怎么样。换成自己的机器，第一件事倒变成了算内存。

## 留到下一年的问题

现在回头看，我更想追问两件事。公司再接一个知识库项目，能不能用同一批问题比较两种分块方法？自己的 Agent 拆完任务，哪几步能用程序检查，哪几步得留给人看？
