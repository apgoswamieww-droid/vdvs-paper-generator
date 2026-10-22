import { describe, expect, it } from "vitest";
import {
  ALL_PERMISSIONS,
  PERMISSION_CATEGORIES,
  ROLE_PRESETS,
  DEFAULT_ROLE_PERMISSIONS,
  hasPermission,
  type PermissionCode,
} from "@/lib/permissions";

describe("role permissions engine", () => {
  it("has exactly 27 defined permissions in ALL_PERMISSIONS", () => {
    expect(ALL_PERMISSIONS.length).toBe(27);
    // Ensure uniqueness
    const unique = new Set(ALL_PERMISSIONS);
    expect(unique.size).toBe(ALL_PERMISSIONS.length);
  });

  it("ensures every permission category contains valid permissions with Gujarati labels", () => {
    expect(PERMISSION_CATEGORIES.length).toBe(6);

    const categoryPermCodes: string[] = [];

    for (const cat of PERMISSION_CATEGORIES) {
      expect(cat.id).toBeTruthy();
      expect(cat.label).toBeTruthy();
      expect(cat.labelGu).toBeTruthy();
      expect(cat.permissions.length).toBeGreaterThan(0);

      for (const item of cat.permissions) {
        expect(ALL_PERMISSIONS).toContain(item.code);
        expect(item.label).toBeTruthy();
        expect(item.labelGu).toBeTruthy();
        expect(item.description).toBeTruthy();
        categoryPermCodes.push(item.code);
      }
    }

    // Every permission in ALL_PERMISSIONS must belong to exactly one category
    expect(categoryPermCodes.sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  it("ensures all role presets use valid permissions and have unique slugs", () => {
    expect(ROLE_PRESETS.length).toBeGreaterThanOrEqual(5);

    const slugs = new Set<string>();
    for (const preset of ROLE_PRESETS) {
      expect(slugs.has(preset.slug)).toBe(false);
      slugs.add(preset.slug);

      expect(preset.name).toBeTruthy();
      expect(preset.description).toBeTruthy();
      expect(preset.permissions.length).toBeGreaterThan(0);

      for (const perm of preset.permissions) {
        expect(ALL_PERMISSIONS).toContain(perm);
      }
    }
  });

  it("ensures default role permissions cover all base roles", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN).toEqual([...ALL_PERMISSIONS]);
    expect(DEFAULT_ROLE_PERMISSIONS.SCHOOL_ADMIN).toEqual([...ALL_PERMISSIONS]);
    expect(DEFAULT_ROLE_PERMISSIONS.TEACHER.length).toBeGreaterThan(0);
    expect(DEFAULT_ROLE_PERMISSIONS.STUDENT).toEqual(["curriculum:view"]);
  });

  describe("hasPermission helper", () => {
    it("always grants permissions to SUPER_ADMIN and SCHOOL_ADMIN", () => {
      const superAdmin = { role: "SUPER_ADMIN" as const, permissions: [] };
      const schoolAdmin = { role: "SCHOOL_ADMIN" as const, permissions: [] };

      for (const perm of ALL_PERMISSIONS) {
        expect(hasPermission(superAdmin, perm)).toBe(true);
        expect(hasPermission(schoolAdmin, perm)).toBe(true);
      }
    });

    it("falls back to DEFAULT_ROLE_PERMISSIONS when permissions array is empty or null", () => {
      const defaultTeacher = { role: "TEACHER" as const, permissions: null };

      expect(hasPermission(defaultTeacher, "papers:create")).toBe(true);
      expect(hasPermission(defaultTeacher, "questions:view")).toBe(true);
      // Teachers by default cannot publish papers or manage roles
      expect(hasPermission(defaultTeacher, "papers:publish")).toBe(false);
      expect(hasPermission(defaultTeacher, "roles:manage")).toBe(false);
      expect(hasPermission(defaultTeacher, "settings:edit")).toBe(false);
    });

    it("uses custom role permissions array when provided", () => {
      const examInCharge = {
        role: "TEACHER" as const,
        permissions: ["papers:publish", "papers:create", "papers:view"],
      };

      expect(hasPermission(examInCharge, "papers:publish")).toBe(true);
      expect(hasPermission(examInCharge, "papers:create")).toBe(true);
      // Not in the custom permissions list
      expect(hasPermission(examInCharge, "curriculum:manage")).toBe(false);
      expect(hasPermission(examInCharge, "roles:manage")).toBe(false);
    });

    it("safely handles null and undefined users", () => {
      expect(hasPermission(null, "papers:view")).toBe(false);
      expect(hasPermission(undefined, "papers:view")).toBe(false);
    });
  });
});
