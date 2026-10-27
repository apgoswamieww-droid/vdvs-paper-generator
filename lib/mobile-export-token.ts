import { createHmac, timingSafeEqual } from "crypto";

import type { PaperDocumentType } from "@/lib/paper-document";

export type MobileExportFormat = "pdf" | "docx";

export type MobileExportTokenPayload = {
  paperId: string;
  schoolId: string;
  teacherId: string;
  documentType: PaperDocumentType;
  format: MobileExportFormat;
  setCount: number;
  setIndex: number | null;
  includeAnswerKey: boolean;
  exp: number;
};

function secret(): string | null {
  return (
    process.env.MOBILE_EXPORT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.AUTH_SECRET ||
    null
  );
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function signature(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function signMobileExportToken(
  payload: Omit<MobileExportTokenPayload, "exp">,
  ttlSeconds = 300
): string {
  const key = secret();
  if (!key) {
    throw new Error("MOBILE_EXPORT_SECRET is not configured.");
  }

  const body: MobileExportTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + Math.max(30, ttlSeconds),
  };
  const encoded = base64Url(JSON.stringify(body));
  return `${encoded}.${signature(encoded, key)}`;
}

export function verifyMobileExportToken(token: string | null): MobileExportTokenPayload | null {
  if (!token) return null;
  const key = secret();
  if (!key) return null;

  const [encoded, provided] = token.split(".");
  if (!encoded || !provided) return null;

  const expected = signature(encoded, key);
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as
      | MobileExportTokenPayload
      | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!parsed.paperId || !parsed.schoolId || !parsed.teacherId) return null;
    if (parsed.format !== "pdf" && parsed.format !== "docx") return null;
    return parsed;
  } catch {
    return null;
  }
}
