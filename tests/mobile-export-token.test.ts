import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  signMobileExportToken,
  verifyMobileExportToken,
} from "@/lib/mobile-export-token";

const payload = {
  paperId: "paper_1",
  schoolId: "school_1",
  teacherId: "teacher_1",
  documentType: "paper" as const,
  format: "pdf" as const,
  setCount: 2,
  setIndex: null,
  includeAnswerKey: false,
};

beforeEach(() => {
  process.env.MOBILE_EXPORT_SECRET = "unit-test-secret";
  process.env.NEXTAUTH_SECRET = "nextauth-secret";
  process.env.AUTH_SECRET = "auth-secret";
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.MOBILE_EXPORT_SECRET;
  delete process.env.NEXTAUTH_SECRET;
  delete process.env.AUTH_SECRET;
});

describe("mobile export token", () => {
  it("round-trips a signed payload", () => {
    const token = signMobileExportToken(payload);

    expect(verifyMobileExportToken(token)).toEqual(
      expect.objectContaining({
        ...payload,
        exp: expect.any(Number),
      })
    );
  });

  it("rejects a tampered payload", () => {
    const token = signMobileExportToken(payload);
    const [encoded, signature] = token.split(".");
    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    const tampered = Buffer.from(
      JSON.stringify({ ...decoded, schoolId: "other_school" })
    ).toString("base64url");

    expect(verifyMobileExportToken(`${tampered}.${signature}`)).toBeNull();
  });

  it("rejects a token after its expiry", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const token = signMobileExportToken(payload, 30);

    vi.spyOn(Date, "now").mockReturnValue(1_031_000);
    expect(verifyMobileExportToken(token)).toBeNull();
  });

  it("fails closed when no secret is configured", () => {
    delete process.env.MOBILE_EXPORT_SECRET;
    delete process.env.NEXTAUTH_SECRET;
    delete process.env.AUTH_SECRET;

    expect(() => signMobileExportToken(payload)).toThrow("MOBILE_EXPORT_SECRET");
    expect(verifyMobileExportToken("anything.signature")).toBeNull();
  });
});
