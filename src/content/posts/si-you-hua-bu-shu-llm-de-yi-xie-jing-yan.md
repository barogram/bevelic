---
title: "在本地用 Ollama 跑大模型"
pubDatetime: "2024-02-12T00:47:53+08:00"
description: "我在 Mac 和服务器上试过的部署方式，以及选模型时怎么算内存和显存。"
slug: "si-you-hua-bu-shu-llm-de-yi-xie-jing-yan"
legacyPath: "/2024/02/12/si-you-hua-bu-shu-llm-de-yi-xie-jing-yan/"
tags: ["LLM", "Ollama", "私有化", "部署"]
categories: ["AI", "LLM", "运维"]
topic: "ai"
note: "这是一份本地部署思路的旧笔记。示例中的兼容接口、模型名字和命令可能随版本变化，复现前请核对版本。"
recordedOn: "2026-03-18"
retrospective: true
---

2024 年，我想试试不调外部 API，手头的机器能跑多大的模型。

当时调 API 的花销越来越多。有些数据我又想留在本机，索性把调试和微调的环境也一起搭起来。

## 选型

### 方案对比

| 方案 | 优点 | 缺点 |
|------|------|------|
| Ollama | 简单，Mac 也能跑 | 功能有限 |
| llama.cpp | 性能强 | 配置复杂 |
| vLLM | 生产级别 | 需要 GPU |
| Text Generation WebUI | 界面友好 | 占用高 |

最终选了 **Ollama**，先跑起来再说。

## Mac 本地部署

### 安装

```bash
brew install ollama
```

### 运行

```bash
# 列出可用模型
ollama list

# 拉取模型
ollama pull llama2
ollama pull mistral
ollama pull codellama

# 运行
ollama run llama2
```

### 效果

M1/M2 Mac 跑 7B 模型：
- 能跑，但慢
- 适合测试和调试
- 生产环境还是需要服务器

## 服务器部署

### 硬件

- GPU：RTX 3090 (24GB)
- 内存：64GB
- 系统：Ubuntu 22.04

### Docker 部署

```bash
# 拉取镜像
docker pull ollama/ollama

# 运行
docker run -d \
  --name ollama \
  -v models:/root/.ollama \
  -p 11434:11434 \
  ollama/ollama

# 进入容器
docker exec -it ollama bash

# 拉取模型
ollama pull llama2:70b
```

### GPU 支持

```bash
# 安装 nvidia-docker
apt install nvidia-docker2

# 运行时加 GPU
docker run -d \
  --gpus all \
  --name ollama \
  -v models:/root/.ollama \
  -p 11434:11434 \
  ollama/ollama
```

## API 调用

### OpenAI 兼容 API

```python
import openai

client = openai.OpenAI(
    base_url="http://localhost:11434/v1",
    api_key="ollama"  # 任意字符串
)

response = client.chat.completions.create(
    model="llama2",
    messages=[
        {"role": "user", "content": "Hello!"}
    ]
)

print(response.choices[0].message.content)
```

### 直接调用

```bash
curl http://localhost:11434/api/generate -d '{
  "model": "llama2",
  "prompt": "Why is the sky blue?",
  "stream": false
}'
```

## 性能优化

### 1. 量化

模型太大？量化！

```bash
# Q4_0 量化（最小，最慢）
# Q4_1 量化
# Q5_0, Q5_1 平衡
# Q8_0 接近原版

ollama run llama2:70b-q4_0
```

| 量化 | 70B 原始大小 | 量化后大小 |
|------|-------------|------------|
| FP16 | 140GB | 35GB |
| Q8_0 | - | 70GB |
| Q4_1 | - | 35GB |
| Q4_0 | - | 26GB |

### 2. 批量推理

vLLM 适合批量：

```bash
docker run -d \
  --gpus all \
  -p 8000:8000 \
  -v ./models:/models \
  vllm/vllm-openai \
  --model meta-llama/Llama-2-70b-hf \
  --tensor-parallel-size 2
```

### 3. 量化工具

```bash
# 安装 llama.cpp
git clone https://github.com/ggerganov/llama.cpp
cd llama.cpp

# 量化
python convert.py models/llama-2-70b/
python quantize ./models/llama-2-70b/ggml-model-f16.gguf ./models/llama-2-70b/ggml-model-q4_0.gguf q4_0
```

## 估算显存和限制访问范围

### 1. 显存不够就量化

只粗算权重，70B 个参数按 FP16 存，每个占 2 字节，约 140 GB。按每个参数 4 位算，约 35 GB。实际用 Q4_0 还有额外开销，运行时也需要内存。只看这个估算值，不能判断一张 3090 能否装下整个模型。

### 2. 网络安全

本地部署也要注意安全：

```nginx
# 只允许内网访问
location / {
    allow 10.0.0.0/8;
    allow 172.16.0.0/12;
    allow 192.168.0.0/16;
    deny all;
}
```

### 3. 选对模型

| 用途 | 推荐模型 |
|------|----------|
| 对话 | llama2, mistral |
| 代码 | codellama |
| 中文 | qwen, chatglm |

## 下一步

- 微调模型
- RAG 接入
- Agent 应用
