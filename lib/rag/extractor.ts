import fs from "node:fs";
import path from "node:path";
import { readZipText } from "@/lib/zip-read";

export type ExtractedPage = {
  pageNumber: number;
  text: string;
};

export type ExtractionResult = {
  pages: ExtractedPage[];
  totalPages: number;
  ocrPagesUsed: number;
};

export type ExtractOptions = {
  pageFrom?: number | null;
  pageTo?: number | null;
  maxOcrPages?: number;
};

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractDocxParagraphs(xml: string): string[] {
  const paragraphs: string[] = [];
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pXml = pMatch[1];
    const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g;
    let tMatch: RegExpExecArray | null;
    let line = "";
    while ((tMatch = tRegex.exec(pXml)) !== null) {
      line += decodeXmlEntities(tMatch[1]);
    }
    const cleaned = line.trim();
    if (cleaned) paragraphs.push(cleaned);
  }
  return paragraphs;
}

function splitParagraphsIntoLogicalPages(
  paragraphs: string[],
  charsPerPage = 3000
): ExtractedPage[] {
  if (paragraphs.length === 0) return [];
  const pages: ExtractedPage[] = [];
  let buffer = "";
  let pageNumber = 1;

  for (const para of paragraphs) {
    if (buffer.length > 0 && buffer.length + para.length + 2 > charsPerPage) {
      pages.push({ pageNumber, text: buffer.trim() });
      pageNumber += 1;
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }
  if (buffer.trim()) {
    pages.push({ pageNumber, text: buffer.trim() });
  }
  return pages;
}

/**
 * Encodes top-down RGBA pixel bytes into a 24-bit bottom-up BMP buffer
 * so tesseract.js can OCR scanned PDF images without native canvas/sharp.
 */
export function rgbaToBmp(
  rgba: Uint8Array,
  width: number,
  height: number
): Buffer {
  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelDataSize = rowStride * height;
  const headerSize = 54;
  const buf = Buffer.alloc(headerSize + pixelDataSize);

  buf.write("BM", 0, 2, "ascii");
  buf.writeUInt32LE(headerSize + pixelDataSize, 2);
  buf.writeUInt32LE(headerSize, 10);

  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(0, 30);
  buf.writeUInt32LE(pixelDataSize, 34);

  for (let y = 0; y < height; y++) {
    const srcRow = y * width * 4;
    const dstRow = headerSize + (height - 1 - y) * rowStride;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x * 3;
      buf[di] = rgba[si + 2] ?? 255;
      buf[di + 1] = rgba[si + 1] ?? 255;
      buf[di + 2] = rgba[si] ?? 255;
    }
  }

  return buf;
}

function resolveTesseractLangPath(): string | undefined {
  const candidates = [
    process.env.TESSERACT_LANG_PATH,
    path.join(process.cwd(), "tessdata"),
  ].filter(Boolean) as string[];

  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, "eng.traineddata.gz")) &&
      fs.existsSync(path.join(dir, "guj.traineddata.gz"))
    ) {
      return dir;
    }
  }
  return undefined;
}

/**
 * Extracts normalized page-by-page text from PDF (hybrid per-page text + OCR fallback),
 * DOCX, or TXT/MD files.
 */
export async function extractMaterialPages(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  options?: ExtractOptions
): Promise<ExtractionResult> {
  const lower = fileName.toLowerCase();

  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) {
    const { extractText, getDocumentProxy, extractImages } = await import("unpdf");
    const { text, totalPages } = await extractText(new Uint8Array(buffer), {
      mergePages: false,
    });
    const rawPages = Array.isArray(text) ? text : [String(text ?? "")];
    const docTotal = totalPages || rawPages.length || 1;

    const startPage = Math.max(1, options?.pageFrom ?? 1);
    const endPage = Math.min(docTotal, options?.pageTo ?? docTotal);
    const maxOcrPages = options?.maxOcrPages ?? 50;

    const pages: ExtractedPage[] = [];
    const scannedPageNumbers: number[] = [];

    for (let pageNumber = startPage; pageNumber <= endPage; pageNumber++) {
      const cleaned = normalizeExtractedText(rawPages[pageNumber - 1] ?? "");
      // If a page has meaningful selectable text (>= 40 chars), use it directly;
      // otherwise queue it for OCR so mixed/scanned PDFs don't get skipped.
      if (cleaned.length >= 40) {
        pages.push({ pageNumber, text: cleaned });
      } else {
        scannedPageNumbers.push(pageNumber);
      }
    }

    let ocrPagesUsed = 0;
    if (scannedPageNumbers.length > 0) {
      const toOcr = scannedPageNumbers.slice(0, maxOcrPages);
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const { createWorker, OEM } = await import("tesseract.js");
      const langPath = resolveTesseractLangPath();

      const worker = await createWorker(["eng", "guj"], OEM.LSTM_ONLY, {
        ...(langPath ? { langPath } : {}),
        gzip: true,
        logger: () => {},
      });

      try {
        for (const pageNumber of toOcr) {
          const images = await extractImages(pdf, pageNumber).catch(() => []);
          const pageTexts: string[] = [];

          for (const img of images) {
            if (!img.data || img.width < 50 || img.height < 50) continue;
            const bmp = rgbaToBmp(img.data, img.width, img.height);
            const result = await worker.recognize(bmp);
            const cleaned = normalizeExtractedText(result.data?.text ?? "");
            if (cleaned) pageTexts.push(cleaned);
          }

          const combined = normalizeExtractedText(pageTexts.join("\n\n"));
          if (combined) {
            pages.push({ pageNumber, text: combined });
            ocrPagesUsed += 1;
          }
        }
      } finally {
        await worker.terminate().catch(() => undefined);
      }
    }

    pages.sort((a, b) => a.pageNumber - b.pageNumber);
    return { pages, totalPages: docTotal, ocrPagesUsed };
  }

  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".docx")
  ) {
    const xml = readZipText(buffer, "word/document.xml");
    if (!xml) {
      throw new Error("Invalid DOCX file: missing word/document.xml.");
    }
    const paragraphs = extractDocxParagraphs(xml);
    const pages = splitParagraphsIntoLogicalPages(paragraphs);
    return { pages, totalPages: pages.length || 1, ocrPagesUsed: 0 };
  }

  if (
    mimeType.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md")
  ) {
    const text = normalizeExtractedText(buffer.toString("utf8"));
    const paragraphs = text ? text.split(/\n{2,}/) : [];
    const pages = splitParagraphsIntoLogicalPages(paragraphs);
    return { pages, totalPages: pages.length || 1, ocrPagesUsed: 0 };
  }

  throw new Error(
    "Unsupported file format. Please upload a PDF, DOCX, TXT, or MD file."
  );
}
