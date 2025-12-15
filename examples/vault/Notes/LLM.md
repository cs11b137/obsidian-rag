# LLM Mode

当存在 `OPENAI_API_KEY` 时：

- 索引时会调用 OpenAI Embeddings
- 问答时会调用 Chat Completions

当没有 key 时：

- 仍然可以索引与检索（使用本地 hash embedding）
- 问答接口返回“检索片段拼接摘要”，保证项目可跑

