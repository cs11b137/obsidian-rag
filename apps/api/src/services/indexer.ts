import fs from "node:fs/promises";
import path from "node:path";
import fg from "fast-glob";
import { getDb } from "./db.js";
import { toPosixPath } from "./paths.js";
import { embedTexts } from "./embedding.js";
import { chunkMarkdownByHeadingAndSize } from "./markdown.js";
import { nowMs, sha256Hex } from "./utils.js";

export async function indexVaultIncremental(opts: { vaultPath: string }) {
  const started = nowMs();
  const vaultPath = path.resolve(opts.vaultPath);
  try {
    const st = await fs.stat(vaultPath);
    if (!st.isDirectory()) {
      throw new Error("vaultPath is not a directory");
    }
  } catch {
    throw new Error(
      `vaultPath does not exist or is not accessible: ${vaultPath}`
    );
  }

  const db = getDb();

  const absFiles = await fg(["**/*.md"], {
    cwd: vaultPath,
    dot: false,
    ignore: ["**/.obsidian/**", "**/.trash/**", "**/node_modules/**"],
    absolute: true
  });

  const relFiles = absFiles
    .map((abs) => ({
      abs,
      rel: toPosixPath(path.relative(vaultPath, abs))
    }))
    .sort((a, b) => a.rel.localeCompare(b.rel));

  const existing = new Set<string>();
  for (const f of relFiles) existing.add(f.rel);

  const deleteMissing = db.transaction(() => {
    const rows = db
      .prepare(`SELECT file_path FROM files`)
      .all() as Array<{ file_path: string }>;
    for (const row of rows) {
      if (!existing.has(row.file_path)) {
        db.prepare(`DELETE FROM files WHERE file_path = ?`).run(row.file_path);
      }
    }
  });
  deleteMissing();

  const getFileRow = db.prepare(
    `SELECT id, mtime, content_hash FROM files WHERE file_path = ?`
  );
  const upsertFile = db.prepare(
    `
    INSERT INTO files (file_path, mtime, content_hash, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(file_path) DO UPDATE SET
      mtime=excluded.mtime,
      content_hash=excluded.content_hash,
      updated_at=excluded.updated_at
  `
  );
  const getFileId = db.prepare(`SELECT id FROM files WHERE file_path = ?`);

  const deleteChunksForFile = db.prepare(`DELETE FROM chunks WHERE file_id = ?`);
  const insertChunk = db.prepare(
    `
    INSERT INTO chunks (file_id, heading, anchor, start_line, end_line, text)
    VALUES (?, ?, ?, ?, ?, ?)
  `
  );
  const insertEmbedding = db.prepare(
    `
    INSERT INTO embeddings (chunk_id, dim, vector)
    VALUES (?, ?, ?)
  `
  );

  let indexedFiles = 0;
  let indexedChunks = 0;
  let skippedFiles = 0;

  for (const { abs, rel } of relFiles) {
    const st = await fs.stat(abs);
    const mtime = Math.floor(st.mtimeMs);
    const markdown = await fs.readFile(abs, "utf8");
    const contentHash = sha256Hex(markdown);

    const prev = getFileRow.get(rel) as
      | { id: number; mtime: number; content_hash: string }
      | undefined;
    if (prev && prev.mtime === mtime && prev.content_hash === contentHash) {
      skippedFiles++;
      continue;
    }

    const chunks = chunkMarkdownByHeadingAndSize({
      filePath: rel,
      markdown
    }).filter((c) => c.text.trim().length > 0);

    const embedBatchSize = 64;
    const tx = db.transaction(() => {
      upsertFile.run(rel, mtime, contentHash, nowMs());
      const fileId = (getFileId.get(rel) as { id: number }).id;
      deleteChunksForFile.run(fileId);

      const chunkIds: number[] = [];
      for (const chunk of chunks) {
        const info = insertChunk.run(
          fileId,
          chunk.heading,
          chunk.anchor,
          chunk.start_line,
          chunk.end_line,
          chunk.text
        );
        chunkIds.push(Number(info.lastInsertRowid));
      }

      return { fileId, chunkIds };
    });

    const { chunkIds } = tx();

    for (let i = 0; i < chunks.length; i += embedBatchSize) {
      const slice = chunks.slice(i, i + embedBatchSize);
      const ids = chunkIds.slice(i, i + embedBatchSize);
      const emb = await embedTexts(slice.map((c) => c.text));
      const txEmb = db.transaction(() => {
        for (let j = 0; j < ids.length; j++) {
          const chunkId = ids[j];
          const vector = emb.vectors[j];
          if (!chunkId || !vector) continue;
          insertEmbedding.run(chunkId, emb.dim, JSON.stringify(vector));
        }
      });
      txEmb();
    }

    indexedFiles++;
    indexedChunks += chunks.length;
  }

  return {
    indexedFiles,
    indexedChunks,
    skippedFiles,
    durationMs: nowMs() - started
  };
}
