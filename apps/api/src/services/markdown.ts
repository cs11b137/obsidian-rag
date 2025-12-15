import path from "node:path";
import { slugifyHeading } from "./utils.js";

export type ParsedChunk = {
  heading: string;
  anchor: string;
  start_line: number;
  end_line: number;
  text: string;
};

type Section = {
  heading: string;
  anchor: string;
  startLine: number;
  lines: string[];
};

const HEADING_RE = /^(#{1,6})\s+(.+?)\s*$/;

export function chunkMarkdownByHeadingAndSize(opts: {
  filePath: string;
  markdown: string;
  maxChars?: number;
  minChars?: number;
  overlapChars?: number;
}): ParsedChunk[] {
  const maxChars = opts.maxChars ?? 1200;
  const minChars = opts.minChars ?? 800;
  const overlapChars = opts.overlapChars ?? 200;

  const fileTitle = path.basename(opts.filePath, path.extname(opts.filePath));
  const lines = opts.markdown.split(/\r?\n/);

  const sections: Section[] = [];
  let current: Section | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const m = line.match(HEADING_RE);
    if (m) {
      if (current) sections.push(current);
      const heading = m[2]?.trim() || fileTitle;
      current = {
        heading,
        anchor: slugifyHeading(heading),
        startLine: i + 2,
        lines: []
      };
      continue;
    }
    if (!current) {
      current = {
        heading: fileTitle,
        anchor: slugifyHeading(fileTitle),
        startLine: 1,
        lines: []
      };
    }
    current.lines.push(line);
  }
  if (current) sections.push(current);

  const chunks: ParsedChunk[] = [];
  for (const section of sections) {
    const sectionChunks = chunkLinesByCharWindow({
      heading: section.heading,
      anchor: section.anchor,
      startLine: section.startLine,
      lines: section.lines,
      maxChars,
      minChars,
      overlapChars
    });
    chunks.push(...sectionChunks);
  }

  return chunks.filter((c) => c.text.trim().length > 0);
}

function chunkLinesByCharWindow(opts: {
  heading: string;
  anchor: string;
  startLine: number;
  lines: string[];
  maxChars: number;
  minChars: number;
  overlapChars: number;
}): ParsedChunk[] {
  const { heading, anchor, startLine, lines, maxChars, minChars, overlapChars } =
    opts;

  if (lines.length === 0) {
    return [
      {
        heading,
        anchor,
        start_line: startLine,
        end_line: startLine,
        text: ""
      }
    ];
  }

  const lineLens = lines.map((l) => (l?.length ?? 0) + 1);

  const out: ParsedChunk[] = [];
  let startIdx = 0;
  while (startIdx < lines.length) {
    let endIdx = startIdx;
    let chars = 0;
    while (endIdx < lines.length) {
      const nextChars = chars + (lineLens[endIdx] ?? 0);
      if (nextChars > maxChars && chars >= minChars) break;
      chars = nextChars;
      endIdx++;
      if (chars >= maxChars) break;
    }
    if (endIdx === startIdx) endIdx = Math.min(startIdx + 1, lines.length);

    const chunkLines = lines.slice(startIdx, endIdx);
    const text = chunkLines.join("\n").trimEnd();

    out.push({
      heading,
      anchor,
      start_line: startLine + startIdx,
      end_line: startLine + endIdx - 1,
      text
    });

    if (endIdx >= lines.length) break;

    let backChars = 0;
    let newStartIdx = endIdx - 1;
    while (newStartIdx > startIdx) {
      backChars += lineLens[newStartIdx] ?? 0;
      if (backChars >= overlapChars) break;
      newStartIdx--;
    }
    startIdx = Math.max(newStartIdx, startIdx + 1);
  }

  return out;
}
