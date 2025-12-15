import { type Source } from "@obsidian-rag/shared";
import { getDb } from "./db.js";
import { cosineSimilarity, embedTexts } from "./embedding.js";
import { snippetFromText } from "./utils.js";

type SearchRow = {
  file_path: string;
  heading: string;
  anchor: string;
  text: string;
  dim: number;
  vector: string;
};

export async function searchVault(opts: {
  vaultPath: string;
  query: string;
  topK?: number;
}): Promise<{ results: Source[] }> {
  const topK = Math.max(1, Math.min(opts.topK ?? 8, 50));
  const db = getDb();

  const qEmb = await embedTexts([opts.query]);
  const queryVec = qEmb.vectors[0] ?? [];

  const rows = db
    .prepare(
      `
      SELECT
        files.file_path as file_path,
        chunks.heading as heading,
        chunks.anchor as anchor,
        chunks.text as text,
        embeddings.dim as dim,
        embeddings.vector as vector
      FROM embeddings
      JOIN chunks ON chunks.id = embeddings.chunk_id
      JOIN files ON files.id = chunks.file_id
      WHERE embeddings.dim = ?
    `
    )
    .all(qEmb.dim) as SearchRow[];

  const scored: Source[] = rows
    .map((r) => {
      let vec: number[] = [];
      try {
        vec = JSON.parse(r.vector) as number[];
      } catch {
        vec = [];
      }
      const score = cosineSimilarity(queryVec, vec);
      return {
        filePath: r.file_path,
        heading: r.heading,
        anchor: r.anchor,
        score,
        snippet: snippetFromText(r.text)
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return { results: scored };
}

