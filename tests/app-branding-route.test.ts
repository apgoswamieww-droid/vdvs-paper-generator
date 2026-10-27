import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    school: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));

import { GET, OPTIONS } from "@/app/api/app/branding/route";

const SCHOOL = {
  id: "school_1",
  name: "Delhi Public School",
  slug: "dps",
  logoUrl: "https://cdn.example.com/dps.png",
  isActive: true,
  whiteLabelConfig: {
    enabled: true,
    brandName: "DPS Exams",
    primaryColor: "#123456",
    secondaryColor: "#ABCDEF",
    logoUrl: "https://cdn.example.com/logo.png",
    loginTitle: "Welcome to DPS",
    loginSubtitle: "Teacher and student sign in",
    supportEmail: "help@dps.edu",
    hidePlatformBranding: true,
  },
};

const URL = "http://localhost:3000/api/app/branding";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/app/branding", () => {
  it("requires a school code", async () => {
    const res = await GET(new Request(URL));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "A school code is required.",
    });
    expect(prismaMock.school.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown or inactive school", async () => {
    prismaMock.school.findUnique.mockResolvedValue(null);

    const res = await GET(new Request(`${URL}?school=nope`));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      code: "SCHOOL_NOT_FOUND",
      error: "We could not find an active school with that code.",
    });
  });

  it("resolves and returns a public branding payload", async () => {
    prismaMock.school.findUnique.mockResolvedValue(SCHOOL);

    const res = await GET(new Request(`${URL}?school=DPS`));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(body.version).toMatch(/^[a-f0-9]{16}$/);
    expect(body.school).toEqual({
      id: "school_1",
      slug: "dps",
      name: "Delhi Public School",
      logoUrl: "https://cdn.example.com/dps.png",
    });
    expect(body.branding).toMatchObject({
      enabled: true,
      brandName: "DPS Exams",
      primaryColor: "#123456",
      secondaryColor: "#ABCDEF",
      logoUrl: "https://cdn.example.com/logo.png",
      loginTitle: "Welcome to DPS",
      loginSubtitle: "Teacher and student sign in",
      supportEmail: "help@dps.edu",
      hidePlatformBranding: true,
    });
  });

  it("does not leak web-only fields", async () => {
    prismaMock.school.findUnique.mockResolvedValue({
      ...SCHOOL,
      whiteLabelConfig: {
        ...SCHOOL.whiteLabelConfig,
        customDomain: "exam.dps.edu",
        faviconUrl: "https://cdn.example.com/favicon.png",
        darkLogoUrl: "https://cdn.example.com/dark.png",
      },
    });

    const body = await (await GET(new Request(`${URL}?school=dps`))).json();
    expect(body.branding.customDomain).toBeUndefined();
    expect(body.branding.faviconUrl).toBeUndefined();
    expect(body.branding.darkLogoUrl).toBeUndefined();
  });

  it("answers 500 when the lookup fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    prismaMock.school.findUnique.mockRejectedValue(new Error("db down"));

    const res = await GET(new Request(`${URL}?school=dps`));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: "Could not load school branding.",
    });
    errSpy.mockRestore();
  });
});

describe("OPTIONS /api/app/branding", () => {
  it("answers the CORS preflight", async () => {
    const res = await OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });
});
