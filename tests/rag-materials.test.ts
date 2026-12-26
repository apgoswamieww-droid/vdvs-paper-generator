import { describe, expect, it } from "vitest";
import { chunkMaterialPages, extractKeywords } from "@/lib/rag/chunker";
import { rankChunksForQuery } from "@/lib/rag/retriever";
import { extractMaterialPages, rgbaToBmp } from "@/lib/rag/extractor";

describe("RAG Chunker & Extractor", () => {
  it("chunks multi-page English and Gujarati text with overlap and metadata", () => {
    const longPara =
      "Light travels in a straight line in a homogeneous medium. Reflection occurs when light bounces off a polished surface like a mirror. ".repeat(
        25
      );
    const chunks = chunkMaterialPages(
      [
        { pageNumber: 1, text: "Chapter 10: Light\n" + longPara },
        {
          pageNumber: 2,
          text: "પ્રકરણ ૧૦: પ્રકાશ\nપ્રકાશ સીધી રેખામાં ગતિ કરે છે અને પરાવર્તનના નિયમોનું પાલન કરે છે.",
        },
      ],
      { maxChars: 600, overlapChars: 100 }
    );

    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0].pageNumber).toBe(1);
    expect(chunks[0].heading).toBe("Chapter 10: Light");
    expect(chunks[0].tokenEstimate).toBeGreaterThan(0);
    expect(chunks[0].keywords.length).toBeGreaterThan(0);

    const last = chunks[chunks.length - 1];
    expect(last.pageNumber).toBe(2);
    expect(last.content).toContain("પ્રકાશ સીધી રેખામાં");
  });

  it("extracts keywords from both English and Gujarati text", () => {
    const kw = extractKeywords(
      "Refraction of light through glass prism and પ્રકાશનું વક્રીભવન પ્રિઝમ"
    );
    expect(kw).toContain("refraction");
    expect(kw).toContain("prism");
    expect(kw).toContain("પ્રકાશનું");
  });

  it("extracts plain text material into logical pages", async () => {
    const buf = Buffer.from("Unit 1: Force\n\nForce equals mass times acceleration.", "utf8");
    const res = await extractMaterialPages(buf, "physics.txt", "text/plain");
    expect(res.totalPages).toBe(1);
    expect(res.pages[0].text).toContain("Force equals mass times acceleration");
  });

  it("encodes RGBA pixels into a valid BMP buffer for scanned PDF OCR", () => {
    const rgba = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255]);
    const bmp = rgbaToBmp(rgba, 2, 1);
    expect(bmp.subarray(0, 2).toString("ascii")).toBe("BM");
    expect(bmp.readInt32LE(18)).toBe(2);
    expect(bmp.readInt32LE(22)).toBe(1);
  });
});

describe("RAG Retriever Ranking", () => {
  const sampleChunks = [
    {
      id: "c1",
      chunkIndex: 0,
      pageNumber: 1,
      heading: "Introduction to Acids",
      content: "Acids taste sour and turn blue litmus red.",
      tokenEstimate: 20,
      keywords: ["acids", "sour", "litmus"],
    },
    {
      id: "c2",
      chunkIndex: 1,
      pageNumber: 2,
      heading: "Ohm's Law",
      content: "Electric current is directly proportional to potential difference across a conductor.",
      tokenEstimate: 25,
      keywords: ["electric", "current", "ohm", "conductor"],
    },
    {
      id: "c3",
      chunkIndex: 2,
      pageNumber: 3,
      heading: "Bases and Alkalis",
      content: "Bases taste bitter and turn red litmus blue.",
      tokenEstimate: 20,
      keywords: ["bases", "bitter", "litmus"],
    },
  ];

  it("ranks chunks matching the query highest and falls back cleanly when unmatched", () => {
    const ranked = rankChunksForQuery(sampleChunks, "electric current ohm", 2);
    expect(ranked[0].id).toBe("c2");
    const fallback = rankChunksForQuery(sampleChunks, "photosynthesis", 2);
    expect(fallback).toHaveLength(2);
  });

  it("evenly samples chunks when query is empty", () => {
    const sampled = rankChunksForQuery(sampleChunks, "", 2);
    expect(sampled).toHaveLength(2);
    expect(sampled[0].id).toBe("c1");
    expect(sampled[1].id).toBe("c2");
  });
});
