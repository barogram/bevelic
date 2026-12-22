---
title: "初识 MCP：模型怎么找到外部工具"
pubDatetime: "2025-01-18T01:28:44+08:00"
description: "从工具声明到实际调用，看客户端和服务器各自要做什么。"
slug: "mcp-xie-yi-chu-shi"
legacyPath: "/2025/01/18/mcp-xie-yi-chu-shi/"
tags: ["Agent", "MCP", "协议"]
categories: ["AI", "MCP"]
topic: "ai"
series: "ai-workflow"
recordedOn: "2026-03-18"
retrospective: true
---

Anthropic 在 2024 年 11 月开源了 MCP（Model Context Protocol）。我先拿读文件这个例子来理解它。客户端怎么知道有个工具能读文件？调用时该传哪些参数？

## 两种接法

### 传统方式

```python
# 每个工具单独对接
def search(query): ...
def send_email(to, content): ...
def read_file(path): ...
def call_api(endpoint, data): ...

# 混乱，难以扩展
```

### MCP 方式

```json
{
  "tools": [
    {
      "name": "search",
      "description": "搜索网页信息",
      "inputSchema": {
        "type": "object",
        "properties": {
          "query": {
            "type": "string",
            "description": "搜索关键词"
          }
        },
        "required": ["query"]
      }
    }
  ]
}
```

标准化了。

## 架构

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Claude    │────▶│    MCP      │────▶│   工具      │
│   Desktop   │     │   Server    │     │  (本地/远程)│
└─────────────┘     └─────────────┘     └─────────────┘
```

- **MCP Host**：Claude Desktop、Cursor 等
- **MCP Server**：提供工具的服务
- **MCP Client**：连接 Server

## 客户端怎么认识一个新工具

### 1. 工具定义统一

每个工具都要声明名字、用途和输入参数。比如下面这个读文件的工具。

```json
{
  "name": "filesystem_read",
  "description": "读取文件内容",
  "inputSchema": {
    "type": "object",
    "properties": {
      "path": {"type": "string"},
      "lines": {"type": "number"}
    }
  }
}
```

### 2. 调用范围

- 本地工具：文件、命令行
- 远程工具：API 调用

能发现一个工具，和用户同意这次调用，是两件事。实际使用时还要核对客户端的权限设置。

### 3. 动态发现

```python
# 查询可用工具
tools = client.list_tools()
# 自动发现，不需要硬编码
```

## 示例

### 本地文件工具

```json
{
  "name": "filesystem",
  "tools": [
    {
      "name": "read_file",
      "description": "读取文件",
      "inputSchema": {
        "type": "object",
        "properties": {
          "path": {"type": "string"}
        },
        "required": ["path"]
      }
    },
    {
      "name": "write_file",
      "description": "写入文件",
      "inputSchema": {
        "type": "object",
        "properties": {
          "path": {"type": "string"},
          "content": {"type": "string"}
        },
        "required": ["path", "content"]
      }
    }
  ]
}
```

### 数据库工具

```json
{
  "name": "database",
  "tools": [
    {
      "name": "query",
      "description": "执行 SQL 查询",
      "inputSchema": {
        "type": "object",
        "properties": {
          "sql": {"type": "string"}
        },
        "required": ["sql"]
      }
    }
  ]
}
```

## 使用场景

- **开发工具**：代码编辑、调试
- **数据处理**：数据库查询、文件处理
- **自动化**：工作流、脚本执行
- **信息获取**：网页搜索、知识库
