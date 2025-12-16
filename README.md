# Obsidian RAG (Local Knowledge Base Q&A, SQLite + Vector Search)

This project reads a local Obsidian Vault (a Markdown folder), performs **incremental indexing** (split by headings + chunking + embeddings), and provides a Web UI for Q&A. Answers return structured `sources` (file path + heading anchor + chunk snippet).

## Repository Structure

- `apps/api`: Fastify + TypeScript (index/search/chat APIs, SQLite storage)
- `apps/web`: Vue3 + Vite + TailwindCSS (configure vaultPath, index, ask questions, display citations)
- `packages/shared`: shared types and Zod schemas
- `data`: generated at runtime (`config.json`, `index.db`, already in `.gitignore`)
- `examples/vault`: minimal example vault (to test immediately)

## Quick Start

### 1) Install dependencies

```bash
pnpm i
```

### 2) Configure environment variables (optional)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

- With `OPENAI_API_KEY`: enables OpenAI Embeddings + Chat Completion
- Without a key: still runnable using local hash embeddings + “no-LLM mode” answers

### 3) Start development

```bash
pnpm dev
```

- Web: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:8787`

## Usage

1. Open the Web page and fill in `Vault Path` (the **absolute path** to your local vault folder)
2. Click “Start Indexing”
3. Type your question and send

### Try it now (example vault)

Set `Vault Path` to the **absolute path** of `examples/vault`, index it, then ask:

- “What is the basic RAG workflow?”
- “What does no-LLM mode do?”

## API (Backend)

> The Web UI is already integrated with these endpoints.

- `POST /api/config`: `{ vaultPath: string }` → saved to `data/config.json`
- `POST /api/index`: trigger scan + incremental indexing
- `POST /api/search`: `{ query: string, topK?: number }` → vector search results
- `POST /api/chat`: `{ question: string, topK?: number }` → retrieve + build context + (optional) LLM generation

## SQLite Tables

- `files(id, file_path, mtime, content_hash, updated_at)`
- `chunks(id, file_id, heading, anchor, start_line, end_line, text)`
- `embeddings(chunk_id, dim, vector)`

DB file location: `data/index.db`

## FAQ

### 1) Can I use it without OPENAI_API_KEY?

Yes:

- Indexing and retrieval still work (using local hash embeddings; MVP-level but runnable)
- `/api/chat` returns a “retrieved snippets + stitched summary” answer and will not call external models

### 2) How do I set vaultPath?

Use the **absolute path** of your vault folder (e.g., macOS: `/Users/xxx/Documents/MyVault`).

### 3) Why doesn’t copying `obsidian://open` work?

URL scheme support can vary by OS / Obsidian installation. You can also use the `[[path#heading]]` citation format (one-click copy in the UI).

## Scripts

- `pnpm dev`: builds `packages/shared`, then starts `apps/api` + `apps/web` in parallel
- `pnpm lint`: ESLint
- `pnpm typecheck`: TypeScript type checking
