import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "@prisma/client";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    appConfig: {
      findUnique: vi.fn(),
      create: vi.fn(),
      upsert: vi.fn(),
    },
    school: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));

import { GET } from "@/app/api/app/init/route";

const NOW = new Date("2026-10-07T10:00:00.000Z");
const URL = "http://localhost:3000/api/app/init";

function row(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    id: "app_config",
    androidVersion: "1.2.0",
    androidCompulsoryUpdate: true,
    iosVersion: "1.1.0",
    iosCompulsoryUpdate: false,
    maintenanceMode: true,
    updatedAt: NOW,
    ...overrides,
  };
}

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
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/app/init", () => {
  it("returns the public payload for the mobile boot check", async () => {
    prismaMock.appConfig.findUnique.mockResolvedValue(row());
    const res = await GET(new Request(URL));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      maintenance_mode: true,
      android: { version: "1.2.0", compulsory_update: true },
      ios: { version: "1.1.0", compulsory_update: false },
      updated_at: NOW.toISOString(),
      branding: null,
    });
    expect(prismaMock.school.findUnique).not.toHaveBeenCalled();
  });

  it("includes branding when a valid school code is supplied", async () => {
    prismaMock.appConfig.findUnique.mockResolvedValue(row());
    prismaMock.school.findUnique.mockResolvedValue(SCHOOL);

    const res = await GET(new Request(`${URL}?school=DPS`));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(prismaMock.school.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: "dps" } })
    );
    expect(body.branding.school.slug).toBe("dps");
    expect(body.branding.branding.brandName).toBe("DPS Exams");
    expect(body.branding.branding.primaryColor).toBe("#123456");
  });

  it("rejects an unknown or inactive school code", async () => {
    prismaMock.school.findUnique.mockResolvedValue(null);

    const res = await GET(new Request(`${URL}?school=missing`));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      code: "SCHOOL_NOT_FOUND",
      error: "We could not find an active school with that code.",
    });
    expect(prismaMock.appConfig.findUnique).not.toHaveBeenCalled();
  });

  it("bootstraps the singleton on first read", async () => {
    prismaMock.appConfig.findUnique.mockResolvedValue(null);
    prismaMock.appConfig.create.mockResolvedValue(row());
    const res = await GET(new Request(URL));
    expect(res.status).toBe(200);
    expect(prismaMock.appConfig.create).toHaveBeenCalledWith({
      data: { id: "app_config" },
    });
  });

  it("answers 500 when the config cannot be read", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    prismaMock.appConfig.findUnique.mockRejectedValue(new Error("db down"));
    const res = await GET(new Request(URL));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: "Could not load app configuration.",
    });
    errSpy.mockRestore();
  });
});
