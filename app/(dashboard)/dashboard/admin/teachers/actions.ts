"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../scope";

export type TeacherActionResult = {
  success: boolean;
  error?: string;
  tempPassword?: string;
  teacherId?: string;
};

// ============================================================
//  Validation Schemas
// ============================================================

const teacherProfileSchema = z.object({
  employeeCode: z.string().trim().max(50).optional().nullable(),
  designation: z.string().trim().max(80).optional().nullable(),
  qualification: z.string().trim().max(100).optional().nullable(),
  gender: z.string().trim().max(20).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  joiningDate: z.string().optional().nullable(),
  phoneNumber: z.string().trim().max(25).optional().nullable(),
  alternatePhone: z.string().trim().max(25).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),
  experienceYears: z.number().int().min(0).max(60).optional().nullable(),
  emergencyContact: z.string().trim().max(80).optional().nullable(),
  emergencyPhone: z.string().trim().max(25).optional().nullable(),
  bio: z.string().trim().max(2000).optional().nullable(),
});

const createTeacherSchema = z.object({
  name: z.string().trim().min(2, "Teacher name must be at least 2 characters.").max(100),
  email: z.string().toLowerCase().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  schoolRoleId: z.string().trim().optional().nullable(),
  subjectIds: z.array(z.string()).optional().default([]),
  isActive: z.boolean().default(true),
  avatarUrl: z.string().trim().url().optional().or(z.literal("")).nullable(),
  profile: teacherProfileSchema.optional(),
});

const updateTeacherSchema = z.object({
  teacherId: z.string().min(1),
  name: z.string().trim().min(2, "Teacher name must be at least 2 characters.").max(100),
  email: z.string().toLowerCase().trim().email("Enter a valid email address."),
  schoolRoleId: z.string().trim().optional().nullable(),
  subjectIds: z.array(z.string()).optional().default([]),
  isActive: z.boolean().default(true),
  avatarUrl: z.string().trim().url().optional().or(z.literal("")).nullable(),
  password: z.string().min(6).optional().or(z.literal("")),
  profile: teacherProfileSchema.optional(),
});

function parseDateSafe(val?: string | null): Date | null {
  if (!val || !val.trim()) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

// ============================================================
//  Create Teacher
// ============================================================

export async function createTeacher(raw: unknown): Promise<TeacherActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = createTeacherSchema.safeParse(raw);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input data." };
    }

    const { name, email, password, schoolRoleId, subjectIds, isActive, avatarUrl, profile } = parsed.data;

    // Check custom role
    if (schoolRoleId) {
      const roleExists = await prisma.schoolRole.findFirst({
        where: { id: schoolRoleId, schoolId: scope.schoolId },
        select: { id: true },
      });
      if (!roleExists) {
        return { success: false, error: "Selected role does not belong to this school." };
      }
    }

    // Check subjects belong to school
    if (subjectIds.length > 0) {
      const foundCount = await prisma.subject.count({
        where: { id: { in: subjectIds }, schoolId: scope.schoolId },
      });
      if (foundCount !== subjectIds.length) {
        return { success: false, error: "One or more selected subjects do not belong to this school." };
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newTeacher = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "TEACHER",
          schoolRoleId: schoolRoleId || null,
          isActive,
          avatarUrl: avatarUrl || null,
          schoolId: scope.schoolId,
          assignedSubjects:
            subjectIds.length > 0
              ? {
                  create: subjectIds.map((subjectId) => ({
                    subject: { connect: { id: subjectId } },
                  })),
                }
              : undefined,
        },
        select: { id: true },
      });

      if (profile) {
        await tx.teacherProfile.create({
          data: {
            userId: user.id,
            employeeCode: profile.employeeCode || null,
            designation: profile.designation || null,
            qualification: profile.qualification || null,
            gender: profile.gender || null,
            dateOfBirth: parseDateSafe(profile.dateOfBirth),
            joiningDate: parseDateSafe(profile.joiningDate),
            phoneNumber: profile.phoneNumber || null,
            alternatePhone: profile.alternatePhone || null,
            address: profile.address || null,
            city: profile.city || null,
            state: profile.state || null,
            pincode: profile.pincode || null,
            experienceYears: typeof profile.experienceYears === "number" ? profile.experienceYears : 0,
            emergencyContact: profile.emergencyContact || null,
            emergencyPhone: profile.emergencyPhone || null,
            bio: profile.bio || null,
          },
        });
      }

      return user;
    });

    revalidatePath("/dashboard/admin/teachers");
    revalidatePath("/dashboard/admin/users");
    return { success: true, teacherId: newTeacher.id };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { success: false, error: "A teacher with this email address already exists." };
    }
    return { success: false, error: err instanceof Error ? err.message : "Failed to create teacher." };
  }
}

// ============================================================
//  Update Teacher
// ============================================================

export async function updateTeacher(raw: unknown): Promise<TeacherActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = updateTeacherSchema.safeParse(raw);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input data." };
    }

    const { teacherId, name, email, schoolRoleId, subjectIds, isActive, avatarUrl, password, profile } = parsed.data;

    const existingTeacher = await prisma.user.findFirst({
      where: { id: teacherId, schoolId: scope.schoolId, role: "TEACHER" },
      select: { id: true },
    });
    if (!existingTeacher) {
      return { success: false, error: "Teacher not found in your school." };
    }

    if (schoolRoleId) {
      const roleExists = await prisma.schoolRole.findFirst({
        where: { id: schoolRoleId, schoolId: scope.schoolId },
        select: { id: true },
      });
      if (!roleExists) {
        return { success: false, error: "Selected role does not belong to this school." };
      }
    }

    if (subjectIds.length > 0) {
      const foundCount = await prisma.subject.count({
        where: { id: { in: subjectIds }, schoolId: scope.schoolId },
      });
      if (foundCount !== subjectIds.length) {
        return { success: false, error: "One or more selected subjects do not belong to this school." };
      }
    }

    let passwordHash: string | undefined = undefined;
    if (password && password.trim().length >= 6) {
      passwordHash = await bcrypt.hash(password.trim(), 12);
    }

    await prisma.$transaction(async (tx) => {
      // Update assigned subjects
      await tx.teacherSubject.deleteMany({ where: { teacherId } });
      if (subjectIds.length > 0) {
        await tx.teacherSubject.createMany({
          data: subjectIds.map((subjectId) => ({ teacherId, subjectId })),
        });
      }

      // Update User
      await tx.user.update({
        where: { id: teacherId },
        data: {
          name,
          email,
          schoolRoleId: schoolRoleId || null,
          isActive,
          avatarUrl: avatarUrl || null,
          ...(passwordHash ? { passwordHash } : {}),
        },
      });

      // Upsert TeacherProfile
      if (profile) {
        const profileData = {
          employeeCode: profile.employeeCode || null,
          designation: profile.designation || null,
          qualification: profile.qualification || null,
          gender: profile.gender || null,
          dateOfBirth: parseDateSafe(profile.dateOfBirth),
          joiningDate: parseDateSafe(profile.joiningDate),
          phoneNumber: profile.phoneNumber || null,
          alternatePhone: profile.alternatePhone || null,
          address: profile.address || null,
          city: profile.city || null,
          state: profile.state || null,
          pincode: profile.pincode || null,
          experienceYears: typeof profile.experienceYears === "number" ? profile.experienceYears : 0,
          emergencyContact: profile.emergencyContact || null,
          emergencyPhone: profile.emergencyPhone || null,
          bio: profile.bio || null,
        };

        await tx.teacherProfile.upsert({
          where: { userId: teacherId },
          create: {
            userId: teacherId,
            ...profileData,
          },
          update: profileData,
        });
      }
    });

    revalidatePath("/dashboard/admin/teachers");
    revalidatePath(`/dashboard/admin/teachers/${teacherId}`);
    revalidatePath("/dashboard/admin/users");
    return { success: true, teacherId };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { success: false, error: "A teacher with this email address already exists." };
    }
    return { success: false, error: err instanceof Error ? err.message : "Failed to update teacher." };
  }
}

// ============================================================
//  Delete Teacher
// ============================================================

export async function deleteTeacher(raw: unknown): Promise<TeacherActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = z.object({ teacherId: z.string().min(1) }).safeParse(raw);
    if (!parsed.success) return { success: false, error: "Invalid request." };

    const teacher = await prisma.user.findFirst({
      where: { id: parsed.data.teacherId, schoolId: scope.schoolId, role: "TEACHER" },
      select: { id: true },
    });
    if (!teacher) return { success: false, error: "Teacher not found in your school." };

    await prisma.user.delete({
      where: { id: parsed.data.teacherId },
    });

    revalidatePath("/dashboard/admin/teachers");
    revalidatePath("/dashboard/admin/users");
    return { success: true, teacherId: parsed.data.teacherId };
  } catch {
    return { success: false, error: "Could not delete teacher (they have authored papers or question imports)." };
  }
}

// ============================================================
//  Reset Teacher Password
// ============================================================

export async function resetTeacherPassword(raw: unknown): Promise<TeacherActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = z.object({
      teacherId: z.string().min(1),
      newPassword: z.string().min(6).optional(),
    }).safeParse(raw);
    if (!parsed.success) return { success: false, error: "Invalid request." };

    const teacher = await prisma.user.findFirst({
      where: { id: parsed.data.teacherId, schoolId: scope.schoolId, role: "TEACHER" },
      select: { id: true },
    });
    if (!teacher) return { success: false, error: "Teacher not found in your school." };

    const plainPassword = parsed.data.newPassword?.trim() || randomBytes(6).toString("base64url");
    const passwordHash = await bcrypt.hash(plainPassword, 12);

    await prisma.user.update({
      where: { id: parsed.data.teacherId },
      data: { passwordHash, mustChangePassword: true },
    });

    return { success: true, teacherId: parsed.data.teacherId, tempPassword: plainPassword };
  } catch {
    return { success: false, error: "Could not reset teacher password." };
  }
}

// ============================================================
//  Toggle Teacher Active Status
// ============================================================

export async function toggleTeacherStatus(raw: unknown): Promise<TeacherActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = z.object({
      teacherId: z.string().min(1),
      isActive: z.boolean(),
    }).safeParse(raw);
    if (!parsed.success) return { success: false, error: "Invalid request." };

    const teacher = await prisma.user.findFirst({
      where: { id: parsed.data.teacherId, schoolId: scope.schoolId, role: "TEACHER" },
      select: { id: true },
    });
    if (!teacher) return { success: false, error: "Teacher not found in your school." };

    await prisma.user.update({
      where: { id: parsed.data.teacherId },
      data: { isActive: parsed.data.isActive },
    });

    revalidatePath("/dashboard/admin/teachers");
    revalidatePath(`/dashboard/admin/teachers/${parsed.data.teacherId}`);
    return { success: true, teacherId: parsed.data.teacherId };
  } catch {
    return { success: false, error: "Failed to update teacher status." };
  }
}

