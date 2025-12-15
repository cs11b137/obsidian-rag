# Engineering Notes

## Incremental Index

增量索引常见做法：

- 扫描所有 `.md`
- 记录 `mtime` 与 `content_hash`
- 未变化则跳过，变化则重建对应文件的 chunks + embeddings

## Chunk Strategy

务实切分：

- 先按 Markdown heading 分段
- 再按字符长度切 chunk（例如 800-1200 chars）并设置 overlap（例如 200 chars）

