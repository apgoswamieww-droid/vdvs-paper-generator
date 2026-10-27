import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    school: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));

import {
  DEFAULT_LOGIN_SUBTITLE,
  DEFAULT_LOGIN_TITLE,
  DEFAULT_PRIMARY_COLOR,
  DEFAULT_SECONDARY_COLOR,
  PLATFORM_NAME,
  getSchoolBrandingBySlug,
  normalizeSchoolSlug,
  resolveSchoolBranding,
} from "@/lib/school-branding";

const SCHOOL = {
  id: "school_1",
  name: "Delhi Public School",
  slug: "dps",
  logoUrl: "https://cdn.example.com/dps.png",
  isActive: true,
  whiteLabelConfig: null as unknown,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("normalizeSchoolSlug", () => {
  it("lowercases and trims valid school codes", () => {
    expect(normalizeSchoolSlug(" DPS ")).toBe("dps");
    expect(normalizeSchoolSlug("green-valley-2")).toBe("green-valley-2");
  });

  it("rejects empty, spaced or unsafe codes", () => {
    for (const value of [null, undefined, "", "   ", "two words", "-dps", "dps!", "a".repeat(65)]) {
      expect(normalizeSchoolSlug(value), String(value)).toBeNull();
    }
  });
});

describe("resolveSchoolBranding", () => {
  it("falls back to neutral platform branding when white-labeling is off", () => {
    const result = resolveSchoolBranding(SCHOOL);

    expect(result.school).toEqual({
      id: "school_1",
      slug: "dps",
      name: "Delhi Public School",
      logoUrl: "https://cdn.example.com/dps.png",
    });
    expect(result.branding).toEqual({
      enabled: false,
      brandName: PLATFORM_NAME,
      primaryColor: DEFAULT_PRIMARY_COLOR,
      secondaryColor: DEFAULT_SECONDARY_COLOR,
      headerBgColor: DEFAULT_PRIMARY_COLOR,
      logoUrl: null,
      loginTitle: DEFAULT_LOGIN_TITLE,
      loginSubtitle: DEFAULT_LOGIN_SUBTITLE,
      loginBannerUrl: null,
      supportEmail: null,
      supportPhone: null,
      footerText: null,
      hidePlatformBranding: false,
    });
  });

  it("resolves enabled white-label values and normalizes colors", () => {
    const result = resolveSchoolBranding({
      ...SCHOOL,
      whiteLabelConfig: {
        enabled: true,
        brandName: " DPS Exams ",
        primaryColor: "#123456",
        secondaryColor: "#abcdef",
        headerBgColor: "#0f172a",
        logoUrl: "https://cdn.example.com/logo.png",
        loginBannerUrl: "https://cdn.example.com/banner.png",
        loginTitle: " Welcome to DPS ",
        loginSubtitle: " Sign in ",
        supportEmail: " help@dps.edu ",
        supportPhone: " +91 99999 99999 ",
        footerText: " Powered by DPS ",
        hidePlatformBranding: true,
      },
    });

    expect(result.branding).toMatchObject({
      enabled: true,
      brandName: "DPS Exams",
      primaryColor: "#123456",
      secondaryColor: "#ABCDEF",
      headerBgColor: "#0F172A",
      logoUrl: "https://cdn.example.com/logo.png",
      loginBannerUrl: "https://cdn.example.com/banner.png",
      loginTitle: "Welcome to DPS",
      loginSubtitle: "Sign in",
      supportEmail: "help@dps.edu",
      supportPhone: "+91 99999 99999",
      footerText: "Powered by DPS",
      hidePlatformBranding: true,
    });
  });

  it("ignores invalid colors and falls back to platform defaults", () => {
    const result = resolveSchoolBranding({
      ...SCHOOL,
      whiteLabelConfig: {
        enabled: true,
        primaryColor: "red",
        secondaryColor: "#12",
        headerBgColor: "not-a-color",
        hidePlatformBranding: false,
      },
    });

    expect(result.branding.primaryColor).toBe(DEFAULT_PRIMARY_COLOR);
    expect(result.branding.secondaryColor).toBe(DEFAULT_SECONDARY_COLOR);
    expect(result.branding.headerBgColor).toBe(DEFAULT_PRIMARY_COLOR);
  });

  it("falls back to the school logo when the white-label logo is not usable", () => {
    const result = resolveSchoolBranding({
      ...SCHOOL,
      whiteLabelConfig: {
        enabled: true,
        logoUrl: "",
        hidePlatformBranding: false,
      },
    });

    expect(result.branding.logoUrl).toBe("https://cdn.example.com/dps.png");
  });

  it("keeps small embedded logos but drops oversized data URLs", () => {
    const small = `data:image/png;base64,${"A".repeat(100)}`;
    const huge = `data:image/png;base64,${"A".repeat(64_001)}`;

    const withSmall = resolveSchoolBranding({
      ...SCHOOL,
      whiteLabelConfig: { enabled: true, logoUrl: small, hidePlatformBranding: false },
    });
    expect(withSmall.branding.logoUrl).toBe(small);

    const withHuge = resolveSchoolBranding({
      ...SCHOOL,
      whiteLabelConfig: { enabled: true, logoUrl: huge, hidePlatformBranding: false },
    });
    expect(withHuge.branding.logoUrl).toBe("https://cdn.example.com/dps.png");
  });

  it("rejects non-http(s) logo URLs", () => {
    const result = resolveSchoolBranding({
      ...SCHOOL,
      logoUrl: "javascript:alert(1)",
      whiteLabelConfig: {
        enabled: true,
        logoUrl: "/uploads/logo.png",
        hidePlatformBranding: false,
      },
    });

    expect(result.branding.logoUrl).toBeNull();
  });

  it("produces a stable 16-char version that changes with the payload", () => {
    const first = resolveSchoolBranding(SCHOOL);
    const second = resolveSchoolBranding(SCHOOL);
    expect(first.version).toBe(second.version);
    expect(first.version).toMatch(/^[a-f0-9]{16}$/);

    const changed = resolveSchoolBranding({
      ...SCHOOL,
      whiteLabelConfig: { enabled: true, brandName: "New Name", hidePlatformBranding: false },
    });
    expect(changed.version).not.toBe(first.version);
  });
});

describe("getSchoolBrandingBySlug", () => {
  it("returns null without querying for an invalid code", async () => {
    expect(await getSchoolBrandingBySlug("bad code")).toBeNull();
    expect(prismaMock.school.findUnique).not.toHaveBeenCalled();
  });

  it("queries by normalized slug", async () => {
    prismaMock.school.findUnique.mockResolvedValue(SCHOOL);

    const result = await getSchoolBrandingBySlug(" DPS ");

    expect(prismaMock.school.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: "dps" } })
    );
    expect(result?.school.slug).toBe("dps");
  });

  it("returns null for unknown or inactive schools", async () => {
    prismaMock.school.findUnique.mockResolvedValue(null);
    expect(await getSchoolBrandingBySlug("dps")).toBeNull();

    prismaMock.school.findUnique.mockResolvedValue({ ...SCHOOL, isActive: false });
    expect(await getSchoolBrandingBySlug("dps")).toBeNull();
  });
});
