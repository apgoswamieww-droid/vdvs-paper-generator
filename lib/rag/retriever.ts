import prisma from "@/lib/prisma";
import { extractKeywords } from "./chunker";

export type RetrievedChunk = {
  id: string;
  chunkIndex: number;
  pageNumber: number | null;
  heading: string | null;
  content: string;
  tokenEstimate: number;
  score: number;
};

const QUERY_NOISE_WORDS = new Set([
  "generate",
  "question",
  "questions",
  "mcq",
  "mcqs",
  "type",
  "from",
  "create",
  "make",
  "give",
  "please",
  "chapter",
  "unit",
  "lesson",
  "topic",
  "about",
  "based",
  "textbook",
  "material",
  "short",
  "long",
  "answer",
  "answers",
  "true",
  "false",
]);

const GUJ_DIGITS = ["૦", "૧", "૨", "૩", "૪", "૫", "૬", "૭", "૮", "૯"];

function toGujaratiDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => GUJ_DIGITS[Number(d)] ?? d);
}

function expandQueryTerms(query: string): string[] {
  const baseTerms = extractKeywords(query, 20).filter(
    (t) => !QUERY_NOISE_WORDS.has(t)
  );
  const rawTokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((t) => t.length >= 1 && !QUERY_NOISE_WORDS.has(t));

  const expanded = new Set<string>([...baseTerms, ...rawTokens]);

  for (const t of [...expanded]) {
    if (/\d/.test(t)) {
      expanded.add(toGujaratiDigits(t));
    }
  }

  if (/\b(chapter|ch|unit|lesson)\b/i.test(query)) {
    expanded.add("પ્રકરણ");
    expanded.add("પાઠ");
  }

  return Array.from(expanded);
}

function evenlySample<
  T extends {
    id: string;
    chunkIndex: number;
    pageNumber: number | null;
    heading: string | null;
    content: string;
    tokenEstimate: number;
  },
>(chunks: T[], topK: number): RetrievedChunk[] {
  if (chunks.length <= topK) {
    return chunks.map((c) => ({
      id: c.id,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      heading: c.heading,
      content: c.content,
      tokenEstimate: c.tokenEstimate,
      score: 1,
    }));
  }
  const step = chunks.length / topK;
  const sampled: RetrievedChunk[] = [];
  for (let i = 0; i < topK; i++) {
    const c = chunks[Math.floor(i * step)];
    sampled.push({
      id: c.id,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      heading: c.heading,
      content: c.content,
      tokenEstimate: c.tokenEstimate,
      score: 1,
    });
  }
  return sampled;
}

export function rankChunksForQuery<
  T extends {
    id: string;
    chunkIndex: number;
    pageNumber: number | null;
    heading: string | null;
    content: string;
    tokenEstimate: number;
    keywords: string[];
  },
>(chunks: T[], query?: string, topK = 8): RetrievedChunk[] {
  if (chunks.length === 0) return [];

  const trimmed = (query ?? "").trim().toLowerCase();
  if (!trimmed) {
    return evenlySample(chunks, topK);
  }

  const terms = expandQueryTerms(trimmed);
  if (terms.length === 0) {
    return evenlySample(chunks, topK);
  }

  const scored = chunks.map((c) => {
    const contentLower = c.content.toLowerCase();
    const headingLower = (c.heading ?? "").toLowerCase();
    const keywordSet = new Set(c.keywords.map((k) => k.toLowerCase()));

    let score = 0;
    if (contentLower.includes(trimmed)) score += 10;
    if (headingLower.includes(trimmed)) score += 12;

    for (const term of terms) {
      if (headingLower.includes(term)) score += 5;
      if (keywordSet.has(term)) score += 3;
      if (contentLower.includes(term)) score += 2;
    }

    return {
      id: c.id,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      heading: c.heading,
      content: c.content,
      tokenEstimate: c.tokenEstimate,
      score,
    };
  });

  const matched = scored.filter((c) => c.score > 0);
  if (matched.length === 0) {
    // Graceful fallback: sample substantive chunks instead of failing with 404
    return evenlySample(chunks, topK);
  }

  matched.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.chunkIndex - b.chunkIndex;
  });

  return matched.slice(0, topK);
}

/**
 * Retrieves the top-K most relevant chunks for a school's study material.
 */
export async function retrieveRelevantChunks(params: {
  schoolId: string;
  materialId: string;
  query?: string;
  pageFrom?: number | null;
  pageTo?: number | null;
  topK?: number;
}): Promise<RetrievedChunk[]> {
  const { schoolId, materialId, query, pageFrom, pageTo, topK = 8 } = params;

  const pageFilter: { gte?: number; lte?: number } = {};
  if (typeof pageFrom === "number" && pageFrom > 0) pageFilter.gte = pageFrom;
  if (typeof pageTo === "number" && pageTo > 0) pageFilter.lte = pageTo;

  const candidates = await prisma.materialChunk.findMany({
    where: {
      schoolId,
      materialId,
      ...(Object.keys(pageFilter).length > 0 ? { pageNumber: pageFilter } : {}),
    },
    orderBy: { chunkIndex: "asc" },
    select: {
      id: true,
      chunkIndex: true,
      pageNumber: true,
      heading: true,
      content: true,
      tokenEstimate: true,
      keywords: true,
    },
  });

  return rankChunksForQuery(candidates, query, topK);
}
