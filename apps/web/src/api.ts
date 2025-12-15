import type {
  PostChatBody,
  PostChatResponse,
  PostConfigBody,
  PostSearchBody,
  PostSearchResponse,
  PostIndexResponse
} from "@obsidian-rag/shared";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = typeof data?.error === "string" ? data.error : resp.statusText;
    throw new Error(msg || "Request failed");
  }
  return data as T;
}

export async function getConfig(): Promise<{ vaultPath: string }> {
  const resp = await fetch("/api/config");
  const data = await resp.json().catch(() => ({}));
  return { vaultPath: String(data?.vaultPath ?? "") };
}

export async function saveConfig(body: PostConfigBody): Promise<void> {
  await postJson("/api/config", body);
}

export async function runIndex(): Promise<PostIndexResponse> {
  return await postJson("/api/index", {});
}

export async function search(body: PostSearchBody): Promise<PostSearchResponse> {
  return await postJson("/api/search", body);
}

export async function chat(body: PostChatBody): Promise<PostChatResponse> {
  return await postJson("/api/chat", body);
}

