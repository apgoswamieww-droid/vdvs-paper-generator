"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { resolveAdminScope } from "../scope";
import { ROLE_PRESETS, PermissionCode, ALL_PERMISSIONS } from "@/lib/permissions";

export type SchoolRoleDTO = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  userCount: number;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Automatically seeds default role presets if a school has none yet.
 */
export async function ensureDefaultSchoolRoles(schoolId: string) {
  const count = await prisma.schoolRole.count({ where: { schoolId } });
  if (count > 0) return;

  for (const preset of ROLE_PRESETS) {
    await prisma.schoolRole.create({
      data: {
        schoolId,
        name: preset.name,
        slug: preset.slug,
        description: preset.description,
        isSystem: true,
        permissions: preset.permissions,
      },
    });
  }
}

/**
 * Fetches all roles defined for the school, ordered by system roles first.
 */
export async function listSchoolRoles(
  schoolIdParam?: string
): Promise<{ success: boolean; roles?: SchoolRoleDTO[]; error?: string }> {
  try {
    const scope = await resolveAdminScope(schoolIdParam);
    await ensureDefaultSchoolRoles(scope.schoolId);

    const roles = await prisma.schoolRole.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      include: {
        _count: { select: { users: true } },
      },
    });

    const dtos: SchoolRoleDTO[] = roles.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      description: r.description,
      isSystem: r.isSystem,
      permissions: r.permissions,
      userCount: r._count.users,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));

    return { success: true, roles: dtos };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load roles.",
    };
  }
}

/**
 * Creates or updates a school role with permissions.
 */
export async function saveSchoolRole(input: {
  id?: string;
  name: string;
  description?: string;
  permissions: string[];
  schoolId?: string;
}): Promise<{ success: boolean; roleId?: string; error?: string }> {
  try {
    const scope = await resolveAdminScope(input.schoolId);
    const name = input.name.trim();
    if (!name) return { success: false, error: "Role name is required." };

    // Filter to valid permissions only
    const validPerms = input.permissions.filter((p): p is PermissionCode =>
      ALL_PERMISSIONS.includes(p as PermissionCode)
    );

    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "role";

    if (input.id) {
      // Update existing role
      const existing = await prisma.schoolRole.findFirst({
        where: { id: input.id, schoolId: scope.schoolId },
      });
      if (!existing) {
        return { success: false, error: "Role not found." };
      }

      await prisma.schoolRole.update({
        where: { id: existing.id },
        data: {
          name,
          description: input.description?.trim() || null,
          permissions: validPerms,
        },
      });

      revalidatePath("/dashboard/admin/roles");
      revalidatePath("/dashboard/admin/users");
      return { success: true, roleId: existing.id };
    } else {
      // Create new custom role
      const clash = await prisma.schoolRole.findFirst({
        where: { schoolId: scope.schoolId, slug },
      });
      const uniqueSlug = clash ? `${slug}-${Date.now().toString(36)}` : slug;

      const created = await prisma.schoolRole.create({
        data: {
          schoolId: scope.schoolId,
          name,
          slug: uniqueSlug,
          description: input.description?.trim() || null,
          isSystem: false,
          permissions: validPerms,
        },
      });

      revalidatePath("/dashboard/admin/roles");
      revalidatePath("/dashboard/admin/users");
      return { success: true, roleId: created.id };
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save role.",
    };
  }
}

/**
 * Deletes a custom role. System roles cannot be deleted.
 */
export async function deleteSchoolRole(
  id: string,
  schoolIdParam?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const scope = await resolveAdminScope(schoolIdParam);
    const existing = await prisma.schoolRole.findFirst({
      where: { id, schoolId: scope.schoolId },
      include: { _count: { select: { users: true } } },
    });

    if (!existing) return { success: false, error: "Role not found." };
    if (existing.isSystem) {
      return { success: false, error: "System default roles cannot be deleted." };
    }

    await prisma.schoolRole.delete({
      where: { id: existing.id },
    });

    revalidatePath("/dashboard/admin/roles");
    revalidatePath("/dashboard/admin/users");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete role.",
    };
  }
}
