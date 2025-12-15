import crypto from "node:crypto";

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function collapseWhitespace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function snippetFromText(text: string, maxLen = 240): string {
  const compact = collapseWhitespace(text);
  if (compact.length <= maxLen) return compact;
  return compact.slice(0, maxLen - 1) + "…";
}

export function slugifyHeading(heading: string): string {
  const s = heading
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return s || "section";
}

export function nowMs(): number {
  return Date.now();
}

