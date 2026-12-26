import type { ExtractedPage } from "./extractor";

export type ChunkDraft = {
  chunkIndex: number;
  pageNumber: number;
  heading: string | null;
  content: string;
  tokenEstimate: number;
  keywords: string[];
};

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "this",
  "from",
  "are",
  "was",
  "were",
  "have",
  "has",
  "had",
  "not",
  "but",
  "can",
  "will",
  "into",
  "also",
  "which",
  "their",
  "about",
  "when",
  "what",
  "where",
  "how",
  "why",
  "all",
  "any",
  "more",
  "than",
  "then",
  "such",
  "these",
  "those",
  "they",
  "them",
  "been",
  "being",
  "some",
  "only",
  "other",
  "each",
  "both",
  "very",
  "here",
  "there",
  "over",
  "under",
]);

function detectHeading(text: string): string | null {
  const firstLine = text.split("\n")[0]?.trim() ?? "";
  if (!firstLine || firstLine.length > 90) return null;
  if (
    /^(chapter|unit|lesson|section|topic|પ્રકરણ|પાઠ)\b/i.test(firstLine) ||
    /^#+\s+/.test(firstLine) ||
    (/^[A-Z0-9\s:.-]{4,60}$/.test(firstLine) && /[A-Z]/.test(firstLine))
  ) {
    return firstLine.replace(/^#+\s+/, "").trim();
  }
  return null;
}

export function extractKeywords(text: string, limit = 12): string[] {
  const freq = new Map<string, number>();
  // Match English/alphanumeric words (>=3 chars) and Gujarati/Devanagari words (>=2 chars)
  const tokens =
    text
      .toLowerCase()
      .match(/[a-z0-9]{3,}|[\u0A80-\u0AFF]{2,}|[\u0900-\u097F]{2,}/g) ?? [];

  for (const tok of tokens) {
    if (STOPWORDS.has(tok)) continue;
    freq.set(tok, (freq.get(tok) ?? 0) + 1);
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function splitTextWithOverlap(
  text: string,
  maxChars: number,
  overlapChars: number
): string[] {
  if (text.length <= maxChars) return [text];

  const segments: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(text.length, start + maxChars);

    if (end < text.length) {
      // Prefer breaking on paragraph, then sentence, then whitespace
      const slice = text.slice(start, end);
      const paraBreak = slice.lastIndexOf("\n\n");
      const sentBreak = Math.max(
        slice.lastIndexOf(". "),
        slice.lastIndexOf("। "),
        slice.lastIndexOf("? "),
        slice.lastIndexOf("! ")
      );
      const spaceBreak = slice.lastIndexOf(" ");

      if (paraBreak > maxChars * 0.5) {
        end = start + paraBreak;
      } else if (sentBreak > maxChars * 0.5) {
        end = start + sentBreak + 1;
      } else if (spaceBreak > maxChars * 0.5) {
        end = start + spaceBreak;
      }
    }

    const chunk = text.slice(start, end).trim();
    if (chunk) segments.push(chunk);

    if (end >= text.length) break;
    start = Math.max(start + 1, end - overlapChars);
  }

  return segments;
}

/**
 * Splits extracted pages into overlapping semantic chunks with metadata.
 */
export function chunkMaterialPages(
  pages: ExtractedPage[],
  opts?: { maxChars?: number; overlapChars?: number }
): ChunkDraft[] {
  const maxChars = opts?.maxChars ?? 1200;
  const overlapChars = opts?.overlapChars ?? 180;

  const chunks: ChunkDraft[] = [];
  let lastHeading: string | null = null;
  let chunkIndex = 0;

  for (const page of pages) {
    const cleanPage = page.text.trim();
    if (!cleanPage) continue;

    const segments = splitTextWithOverlap(cleanPage, maxChars, overlapChars);
    for (const content of segments) {
      const foundHeading = detectHeading(content);
      if (foundHeading) lastHeading = foundHeading;

      chunks.push({
        chunkIndex,
        pageNumber: page.pageNumber,
        heading: foundHeading ?? lastHeading,
        content,
        tokenEstimate: Math.max(1, Math.ceil(content.length / 4)),
        keywords: extractKeywords(content),
      });
      chunkIndex += 1;
    }
  }

  return chunks;
}
