import OpenAI from "openai";

export type EmbeddingResult = {
  dim: number;
  vectors: number[][];
};

function getOpenAI(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({ apiKey });
}

export async function embedTexts(texts: string[]): Promise<EmbeddingResult> {
  const client = getOpenAI();
  if (client) return await embedWithOpenAI(client, texts);
  return embedLocally(texts);
}

async function embedWithOpenAI(
  client: OpenAI,
  texts: string[]
): Promise<EmbeddingResult> {
  const model = process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small";
  const resp = await client.embeddings.create({
    model,
    input: texts
  });
  const vectors = resp.data.map((d) => normalize(d.embedding));
  const dim = vectors[0]?.length ?? 0;
  return { dim, vectors };
}

function embedLocally(texts: string[]): EmbeddingResult {
  const dim = 256;
  const vectors = texts.map((t) => localHashedEmbedding(t, dim));
  return { dim, vectors };
}

function localHashedEmbedding(text: string, dim: number): number[] {
  const v = new Array<number>(dim).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}_]+/u)
    .filter(Boolean);
  for (const token of tokens) {
    const idx = fnv1a32(token) % dim;
    v[idx] = (v[idx] ?? 0) + 1;
  }
  return normalize(v);
}

function fnv1a32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function normalize(vector: number[]): number[] {
  let sumSq = 0;
  for (const x of vector) sumSq += x * x;
  const norm = Math.sqrt(sumSq) || 1;
  return vector.map((x) => x / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < n; i++) dot += (a[i] ?? 0) * (b[i] ?? 0);
  return dot;
}
