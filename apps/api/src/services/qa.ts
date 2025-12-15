import OpenAI from "openai";
import { type Source } from "@obsidian-rag/shared";
import { searchVault } from "./search.js";

function getOpenAI(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({ apiKey });
}

export async function chatWithVault(opts: {
  vaultPath: string;
  question: string;
  topK?: number;
}): Promise<{ answer: string; sources: Source[] }> {
  const topK = Math.max(3, Math.min(opts.topK ?? 8, 50));
  const search = await searchVault({
    vaultPath: opts.vaultPath,
    query: opts.question,
    topK
  });
  const sources = search.results.slice(0, topK);

  const client = getOpenAI();
  if (!client) {
    const answer =
      sources.length === 0
        ? "未找到相关内容（无 LLM 模式）。请先索引 vault，或换个问题。"
        : [
            "（无 LLM 模式）我找到了这些可能相关的片段：",
            "",
            ...sources.map(
              (s, i) =>
                `${i + 1}. [[${s.filePath}#${s.heading}]]\n${s.snippet}`
            )
          ].join("\n");
    return { answer, sources };
  }

  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const context = sources
    .map(
      (s) =>
        `[[${s.filePath}#${s.heading}]]\n${s.snippet}\n(Score: ${s.score.toFixed(
          4
        )})`
    )
    .join("\n\n---\n\n");

  const system = [
    "你是知识库助手。回答必须严格基于给定上下文。",
    "如果上下文不足以回答，请明确说不知道，并给出你缺少的信息。",
    "回答后不要编造引用。"
  ].join("\n");

  const user = [
    `Question: ${opts.question}`,
    "",
    "Context:",
    context || "(empty)"
  ].join("\n");

  const resp = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ],
    temperature: 0.2
  });

  const answer =
    resp.choices[0]?.message?.content?.trim() ||
    "（LLM 模式）未生成回答。";

  const citations =
    sources.length === 0
      ? ""
      : "\n\n引用：\n" +
        sources.map((s) => `- [[${s.filePath}#${s.heading}]]`).join("\n");

  return { answer: answer + citations, sources };
}
