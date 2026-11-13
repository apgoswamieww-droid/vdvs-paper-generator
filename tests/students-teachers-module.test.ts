import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  notFound: vi.fn(),
}));

// Mock next/cache
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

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

describe("Student & Teacher Management Module", () => {
  it("validates student registration requirements (name, email, class)", async () => {
    const { createStudent } = await import("../app/(dashboard)/dashboard/admin/students/actions");
    
    // Missing required class and short password
    const result = await createStudent({
      name: "A",
      email: "invalid-email",
      password: "123",
      classLevelId: "",
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("validates teacher registration requirements (name, email, password)", async () => {
    const { createTeacher } = await import("../app/(dashboard)/dashboard/admin/teachers/actions");

    // Missing password and invalid email
    const result = await createTeacher({
      name: "",
      email: "invalid-teacher-email",
      password: "",
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});

