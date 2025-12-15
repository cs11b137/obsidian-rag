# Obsidian RAG（本地知识库问答，SQLite + 向量检索）

本项目读取本地 Obsidian Vault（Markdown 文件夹），做**增量索引**（按 heading 分段 + chunk + embedding），并提供 Web UI 进行提问；回答会返回结构化 `sources`（文件路径 + 标题锚点 + chunk 摘要）。

## 目录结构

- `apps/api`：Fastify + TypeScript（索引/检索/问答 API，SQLite 存储）
- `apps/web`：Vue3 + Vite + TailwindCSS（配置 vaultPath、索引、提问、展示引用）
- `packages/shared`：共享类型与 Zod schema
- `data`：运行时生成（`config.json`、`index.db`，已在 `.gitignore`）
- `examples/vault`：最小示例 vault（方便立刻测试）

## 快速开始

### 1) 安装依赖

```bash
pnpm i
```

### 2) 配置环境变量（可选）

复制 `.env.example` 为 `.env`：

```bash
cp .env.example .env
```

- 配置 `OPENAI_API_KEY` 后启用：OpenAI Embeddings + Chat Completion
- 不配置 key 也可运行：使用本地 hash embedding + “无 LLM 模式”回答

### 3) 启动开发环境

```bash
pnpm dev
```

- Web: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:8787`

## 使用说明

1. 打开 Web 页面，填写 `Vault Path`（本地文件夹的**绝对路径**）
2. 点击“开始索引”
3. 在提问框输入问题并发送

### 立刻体验（示例 vault）

把 `Vault Path` 设置为 `examples/vault` 的**绝对路径**，索引后提问：

- “RAG 的基本流程是什么？”
- “无 LLM 模式会做什么？”

## API（后端）

> Web UI 已对接这些接口。

- `POST /api/config`：`{ vaultPath: string }` 保存到 `data/config.json`
- `POST /api/index`：触发扫描与增量索引
- `POST /api/search`：`{ query: string, topK?: number }` 返回向量检索结果
- `POST /api/chat`：`{ question: string, topK?: number }` 检索 + 组织上下文 +（可选）LLM 生成

## SQLite 表

- `files(id, file_path, mtime, content_hash, updated_at)`
- `chunks(id, file_id, heading, anchor, start_line, end_line, text)`
- `embeddings(chunk_id, dim, vector)`

DB 文件位置：`data/index.db`

## 常见问题

### 1) 不配置 OPENAI_API_KEY 能用吗？

能用：

- 仍然会索引与检索（使用本地 hash embedding，MVP 级别可跑）
- `/api/chat` 会返回“检索片段拼接摘要”，不会调用外部模型

### 2) vaultPath 如何填写？

建议填写 vault 文件夹**绝对路径**（例如 macOS：`/Users/xxx/Documents/MyVault`）。

### 3) 点击复制的 `obsidian://open` 不工作？

不同 Obsidian 安装/系统对 URL scheme 的支持可能不同；你也可以使用 `[[path#heading]]` 形式的引用（UI 中一键复制）。

## 脚本

- `pnpm dev`：先 build `packages/shared`，再并行启动 `apps/api` + `apps/web`
- `pnpm lint`：ESLint
- `pnpm typecheck`：TypeScript 类型检查

