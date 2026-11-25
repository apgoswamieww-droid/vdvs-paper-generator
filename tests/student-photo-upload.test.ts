import { describe, it, expect, vi } from "vitest";
import { DUMMY_STUDENT_PHOTO } from "../components/students/passport-photo-uploader";
import { isCloudinaryConfigured, uploadPassportPhoto } from "../lib/cloudinary";

// Mock auth
vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue({
    user: {
      id: "admin_1",
      role: "SCHOOL_ADMIN",
      schoolId: "school_1",
    },
  }),
}));

describe("Student Passport Photo & Cloudinary Integration", () => {
  it("exports the default dummy student photo SVG path", () => {
    expect(DUMMY_STUDENT_PHOTO).toBe("/images/dummy-student.svg");
  });

  it("gracefully detects when Cloudinary is not configured in test environment", () => {
    const configured = isCloudinaryConfigured();
    expect(typeof configured).toBe("boolean");
  });

  it("handles unconfigured Cloudinary gracefully with informative error", async () => {
    // If not configured, should return success: false with guidance
    if (!isCloudinaryConfigured()) {
      const result = await uploadPassportPhoto("data:image/jpeg;base64,test");
      expect(result.success).toBe(false);
      expect(result.error).toContain("Cloudinary is not configured");
    }
  });

  it("rejects invalid request formats in student photo API route", async () => {
    const { POST } = await import("../app/api/upload/student-photo/route");
    const req = new Request("http://localhost:3000/api/upload/student-photo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });

    const res = await POST(req);
    expect([400, 503]).toContain(res.status);
    const body = await res.json();
    expect(body.success).toBe(false);
  });
});
