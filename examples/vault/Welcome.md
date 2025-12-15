# Welcome

这是示例 Vault，用于测试 Obsidian RAG 的索引、检索和问答。

## 如何使用

- 先在页面里配置 `vaultPath`
- 点击“开始索引”
- 提问：例如“RAG 的基本流程是什么？”

## RAG 基本流程

RAG（Retrieval-Augmented Generation）一般包含两步：

1. 检索（Retrieval）：把问题向量化，去向量库里找相似片段
2. 生成（Generation）：把检索片段作为上下文交给 LLM 生成回答

关键点：

- 索引需要增量更新（mtime + content hash）
- chunk 切分要兼顾语义与长度（heading 分段 + overlap）

