---
title: "做知识库问答，怎么查出是哪一步答错了"
pubDatetime: "2023-06-15T01:14:28+08:00"
description: "先看检索出来的原文，再看模型的回答。文里有分块、向量检索和重排的例子。"
slug: "rag-xi-tong-da-jian-quan-guo-cheng-2023"
legacyPath: "/2023/06/15/rag-xi-tong-da-jian-quan-guo-cheng-2023/"
tags: ["RAG", "向量数据库", "知识库"]
categories: ["AI", "RAG"]
topic: "ai"
note: "这篇笔记起于 2023 年的 RAG 学习。现有示例引用了后来独立发布的 langchain-community 包，复现时请按现行文档核对依赖。"
recordedOn: "2026-03-18"
retrospective: true
---

知识库里明明写了答案，问模型却答不上来。我通常先把送进模型的那几段文字打印出来。要是连原文都没找对，反复修改提示词也没什么用。

## 架构设计

```
用户 → 问题 → 向量化 → 向量检索 → 文档拼接 → LLM → 回答
```

核心流程：
1. 文档入库：PDF/Word/MD → 文本 → 分块 → 向量化 → 存入向量库
2. 查询：用户问题 → 向量化 → 向量检索 Top-K → 拼接上下文 → LLM 生成

## 技术选型

### 向量数据库
| 数据库 | 优点 | 缺点 |
|--------|------|------|
| Qdrant | Rust 实现，性能高 | 社区相对较小 |
| Milvus | 功能完善，分布式 | 重，资源消耗大 |
| Chroma | 简单，Python 原生 | 生产环境不够 |

最终选了 **Qdrant**，部署简单，性能也够用。

### 分块策略
这是 RAG 效果的关键。

试了三种：
- 固定长度（500字符）：效果一般，上下文容易断裂
- 递归分块（按段落、句子）：效果最好
- 语义分块（用 LLM 判断）：成本太高

最终用 **递归分块**：

```python
from langchain.text_splitter import RecursiveCharacterTextSplitter

splitter = RecursiveCharacterTextSplitter(
    chunk_size=500,
    chunk_overlap=50,
    separators=["\n\n", "\n", "。", " ", ""]
)
```

### Embedding 模型
- OpenAI text-embedding-ada-002：效果好，但贵
- 本地模型（sentence-transformers）：免费，效果稍差

前期用 OpenAI，后期考虑切换本地。

## 核心代码

### 文档处理

```python
from langchain_community.document_loaders import PyPDFLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter

def process_document(file_path):
    # 1. 加载文档
    if file_path.endswith('.pdf'):
        loader = PyPDFLoader(file_path)
    elif file_path.endswith('.md'):
        loader = TextLoader(file_path)

    docs = loader.load()

    # 2. 分块
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=50
    )
    chunks = splitter.split_documents(docs)

    # 3. 向量化
    embeddings = OpenAIEmbeddings()
    vectors = embeddings.embed_documents([c.page_content for c in chunks])

    # 4. 存入向量库
    qdrant_client.upsert(
        collection_name="knowledge_base",
        points=[
            {
                "id": i,
                "vector": vectors[i],
                "payload": {"content": chunks[i].page_content}
            }
            for i in range(len(chunks))
        ]
    )
```

### 查询

```python
def query(question, top_k=3):
    # 1. 问题向量化
    embeddings = OpenAIEmbeddings()
    question_vector = embeddings.embed_query(question)

    # 2. 向量检索
    results = qdrant_client.search(
        collection_name="knowledge_base",
        query_vector=question_vector,
        limit=top_k
    )

    # 3. 拼接上下文
    context = "\n\n".join([r.payload["content"] for r in results])

    # 4. LLM 生成
    prompt = f"""基于以下上下文回答问题。

上下文：
{context}

问题：{question}

回答："""

    response = openai.ChatCompletion.create(
        model="gpt-3.5-turbo",
        messages=[{"role": "user", "content": prompt}]
    )

    return response.choices[0].message.content
```

## 检索结果不准时怎么调

### 1. Rerank
直接检索的结果不够准确，加了 rerank 模型：

```python
from langchain_community.cross_encoders import HuggingFaceCrossEncoder

reranker = HuggingFaceCrossEncoder(model_name="BAAI/bge-reranker-base")

def rerank(query, documents):
    scores = reranker.predict([(query, doc) for doc in documents])
    sorted_docs = sorted(zip(documents, scores), key=lambda x: x[1], reverse=True)
    return [d for d, s in sorted_docs[:3]]
```

效果：从 60% 提升到 85%。

### 2. 混合检索
向量检索 + 关键词检索 结合：

```python
# 向量检索
vector_results = vector_db.similarity_search(query)

# 关键词检索
keyword_results = bm25.retrieve(query)

# 合并结果
combined = fusion_rank(vector_results, keyword_results)
```

### 3. Prompt 优化
针对公司场景定制 prompt：

```python
prompt = """你是一个内部知识库助手，只能基于提供的上下文回答。
如果上下文中没有相关信息，请回答"抱歉，我暂时没有找到相关信息"。

回答要求：
1. 简洁明了
2. 如有必要，可以列出参考文档
3. 禁止编造答案

上下文：{context}

问题：{question}

回答："""
```

## 回头查一次错误答案

比如原文是张表，标题写「报销额度」，下一行才有各地的金额。PDF 解析完，标题在一段，金额在另一段。搜「报销额度」只找回标题，就算模型照抄原文，也答不出一个数字。这类表格我会先转成 Markdown，切块时把表头和对应行放在一起。

另一类问题出在叫法上。提问的人说「主机」，文档里写的是「服务器」。把两个词都拿去检索，再对照排在前面的几段原文，比只盯着最后的回答有用。

原文找对了，回答却写错了金额，我才回去看提示词。让模型给出引用，接着逐个数字核对。引用指向正确的文档，不代表它读对了那一行。

当时项目记录里的准确率在 85% 以上。换一批文档和问题，还得重新测。
