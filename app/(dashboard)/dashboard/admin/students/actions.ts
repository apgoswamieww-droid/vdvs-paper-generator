"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Prisma, Medium } from "@prisma/client";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../scope";

export type StudentActionResult = {
  success: boolean;
  error?: string;
  tempPassword?: string;
  studentId?: string;
};

// ============================================================
//  Validation Schemas
// ============================================================

const studentProfileSchema = z.object({
  admissionNumber: z.string().trim().max(50).optional().nullable(),
  rollNumber: z.string().trim().max(30).optional().nullable(),
  section: z.string().trim().max(20).optional().nullable(),
  stream: z.string().trim().max(50).optional().nullable(),
  medium: z.nativeEnum(Medium).optional().nullable(),
  academicYear: z.string().trim().max(30).optional().nullable(),
  admissionDate: z.string().optional().nullable(),

  firstName: z.string().trim().max(50).optional().nullable(),
  middleName: z.string().trim().max(50).optional().nullable(),
  lastName: z.string().trim().max(50).optional().nullable(),
  gender: z.string().trim().max(20).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
  category: z.string().trim().max(30).optional().nullable(),
  religion: z.string().trim().max(40).optional().nullable(),
  caste: z.string().trim().max(40).optional().nullable(),
  motherTongue: z.string().trim().max(40).optional().nullable(),
  nationalId: z.string().trim().max(50).optional().nullable(),

  phoneNumber: z.string().trim().max(25).optional().nullable(),
  alternatePhone: z.string().trim().max(25).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),

  fatherName: z.string().trim().max(80).optional().nullable(),
  fatherPhone: z.string().trim().max(25).optional().nullable(),
  fatherOccupation: z.string().trim().max(80).optional().nullable(),
  fatherEmail: z.string().trim().email().optional().or(z.literal("")).nullable(),

  motherName: z.string().trim().max(80).optional().nullable(),
  motherPhone: z.string().trim().max(25).optional().nullable(),
  motherOccupation: z.string().trim().max(80).optional().nullable(),
  motherEmail: z.string().trim().email().optional().or(z.literal("")).nullable(),

  guardianName: z.string().trim().max(80).optional().nullable(),
  guardianPhone: z.string().trim().max(25).optional().nullable(),
  guardianRelation: z.string().trim().max(40).optional().nullable(),
  guardianOccupation: z.string().trim().max(80).optional().nullable(),

  emergencyContact: z.string().trim().max(80).optional().nullable(),
  emergencyPhone: z.string().trim().max(25).optional().nullable(),
  emergencyRelation: z.string().trim().max(40).optional().nullable(),

  medicalNotes: z.string().trim().max(1000).optional().nullable(),
  allergies: z.string().trim().max(255).optional().nullable(),

  previousSchool: z.string().trim().max(120).optional().nullable(),
  previousClass: z.string().trim().max(50).optional().nullable(),
  transferCertNo: z.string().trim().max(60).optional().nullable(),
});

const createStudentSchema = z.object({
  name: z.string().trim().min(2, "Student name must be at least 2 characters.").max(100),
  email: z.string().toLowerCase().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  classLevelId: z.string().trim().min(1, "Please select a class."),
  isActive: z.boolean().default(true),
  avatarUrl: z.string().trim().url().optional().or(z.literal("")).nullable(),
  profile: studentProfileSchema.optional(),
});

const updateStudentSchema = z.object({
  studentId: z.string().min(1),
  name: z.string().trim().min(2, "Student name must be at least 2 characters.").max(100),
  email: z.string().toLowerCase().trim().email("Enter a valid email address."),
  classLevelId: z.string().trim().min(1, "Please select a class."),
  isActive: z.boolean().default(true),
  avatarUrl: z.string().trim().url().optional().or(z.literal("")).nullable(),
  password: z.string().min(6).optional().or(z.literal("")),
  profile: studentProfileSchema.optional(),
});

function parseDateSafe(val?: string | null): Date | null {
  if (!val || !val.trim()) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

// ============================================================
//  Create Student
// ============================================================

export async function createStudent(raw: unknown): Promise<StudentActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = createStudentSchema.safeParse(raw);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input data." };
    }

    const { name, email, password, classLevelId, isActive, avatarUrl, profile } = parsed.data;

    // Verify class belongs to this school tenant
    const classExists = await prisma.classLevel.findFirst({
      where: { id: classLevelId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!classExists) {
      return { success: false, error: "Selected class does not exist in your school." };
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newStudent = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "STUDENT",
          isActive,
          avatarUrl: avatarUrl || null,
          schoolId: scope.schoolId,
          classLevelId,
        },
        select: { id: true },
      });

      if (profile) {
        await tx.studentProfile.create({
          data: {
            userId: user.id,
            admissionNumber: profile.admissionNumber || null,
            rollNumber: profile.rollNumber || null,
            section: profile.section || null,
            stream: profile.stream || null,
            medium: profile.medium || null,
            academicYear: profile.academicYear || null,
            admissionDate: parseDateSafe(profile.admissionDate),

            firstName: profile.firstName || null,
            middleName: profile.middleName || null,
            lastName: profile.lastName || null,
            gender: profile.gender || null,
            dateOfBirth: parseDateSafe(profile.dateOfBirth),
            bloodGroup: profile.bloodGroup || null,
            category: profile.category || null,
            religion: profile.religion || null,
            caste: profile.caste || null,
            motherTongue: profile.motherTongue || null,
            nationalId: profile.nationalId || null,

            phoneNumber: profile.phoneNumber || null,
            alternatePhone: profile.alternatePhone || null,
            address: profile.address || null,
            city: profile.city || null,
            state: profile.state || null,
            pincode: profile.pincode || null,

            fatherName: profile.fatherName || null,
            fatherPhone: profile.fatherPhone || null,
            fatherOccupation: profile.fatherOccupation || null,
            fatherEmail: profile.fatherEmail || null,

            motherName: profile.motherName || null,
            motherPhone: profile.motherPhone || null,
            motherOccupation: profile.motherOccupation || null,
            motherEmail: profile.motherEmail || null,

            guardianName: profile.guardianName || null,
            guardianPhone: profile.guardianPhone || null,
            guardianRelation: profile.guardianRelation || null,
            guardianOccupation: profile.guardianOccupation || null,

            emergencyContact: profile.emergencyContact || null,
            emergencyPhone: profile.emergencyPhone || null,
            emergencyRelation: profile.emergencyRelation || null,

            medicalNotes: profile.medicalNotes || null,
            allergies: profile.allergies || null,

            previousSchool: profile.previousSchool || null,
            previousClass: profile.previousClass || null,
            transferCertNo: profile.transferCertNo || null,
          },
        });
      }

      return user;
    });

    revalidatePath("/dashboard/admin/students");
    revalidatePath("/dashboard/admin/users");
    return { success: true, studentId: newStudent.id };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { success: false, error: "A student with this email address already exists." };
    }
    return { success: false, error: err instanceof Error ? err.message : "Failed to create student." };
  }
}

// ============================================================
//  Update Student
// ============================================================

export async function updateStudent(raw: unknown): Promise<StudentActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = updateStudentSchema.safeParse(raw);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input data." };
    }

    const { studentId, name, email, classLevelId, isActive, avatarUrl, password, profile } = parsed.data;

    const existingStudent = await prisma.user.findFirst({
      where: { id: studentId, schoolId: scope.schoolId, role: "STUDENT" },
      select: { id: true },
    });
    if (!existingStudent) {
      return { success: false, error: "Student not found in your school." };
    }

    // Verify class
    const classExists = await prisma.classLevel.findFirst({
      where: { id: classLevelId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!classExists) {
      return { success: false, error: "Selected class does not exist in your school." };
    }

    let passwordHash: string | undefined = undefined;
    if (password && password.trim().length >= 6) {
      passwordHash = await bcrypt.hash(password.trim(), 12);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: studentId },
        data: {
          name,
          email,
          classLevelId,
          isActive,
          avatarUrl: avatarUrl || null,
          ...(passwordHash ? { passwordHash } : {}),
        },
      });

      if (profile) {
        const profileData = {
          admissionNumber: profile.admissionNumber || null,
          rollNumber: profile.rollNumber || null,
          section: profile.section || null,
          stream: profile.stream || null,
          medium: profile.medium || null,
          academicYear: profile.academicYear || null,
          admissionDate: parseDateSafe(profile.admissionDate),

          firstName: profile.firstName || null,
          middleName: profile.middleName || null,
          lastName: profile.lastName || null,
          gender: profile.gender || null,
          dateOfBirth: parseDateSafe(profile.dateOfBirth),
          bloodGroup: profile.bloodGroup || null,
          category: profile.category || null,
          religion: profile.religion || null,
          caste: profile.caste || null,
          motherTongue: profile.motherTongue || null,
          nationalId: profile.nationalId || null,

          phoneNumber: profile.phoneNumber || null,
          alternatePhone: profile.alternatePhone || null,
          address: profile.address || null,
          city: profile.city || null,
          state: profile.state || null,
          pincode: profile.pincode || null,

          fatherName: profile.fatherName || null,
          fatherPhone: profile.fatherPhone || null,
          fatherOccupation: profile.fatherOccupation || null,
          fatherEmail: profile.fatherEmail || null,

          motherName: profile.motherName || null,
          motherPhone: profile.motherPhone || null,
          motherOccupation: profile.motherOccupation || null,
          motherEmail: profile.motherEmail || null,

          guardianName: profile.guardianName || null,
          guardianPhone: profile.guardianPhone || null,
          guardianRelation: profile.guardianRelation || null,
          guardianOccupation: profile.guardianOccupation || null,

          emergencyContact: profile.emergencyContact || null,
          emergencyPhone: profile.emergencyPhone || null,
          emergencyRelation: profile.emergencyRelation || null,

          medicalNotes: profile.medicalNotes || null,
          allergies: profile.allergies || null,

          previousSchool: profile.previousSchool || null,
          previousClass: profile.previousClass || null,
          transferCertNo: profile.transferCertNo || null,
        };

        await tx.studentProfile.upsert({
          where: { userId: studentId },
          create: {
            userId: studentId,
            ...profileData,
          },
          update: profileData,
        });
      }
    });

    revalidatePath("/dashboard/admin/students");
    revalidatePath(`/dashboard/admin/students/${studentId}`);
    revalidatePath("/dashboard/admin/users");
    return { success: true, studentId };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { success: false, error: "A student with this email address already exists." };
    }
    return { success: false, error: err instanceof Error ? err.message : "Failed to update student." };
  }
}

// ============================================================
//  Delete Student
// ============================================================

export async function deleteStudent(raw: unknown): Promise<StudentActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = z.object({ studentId: z.string().min(1) }).safeParse(raw);
    if (!parsed.success) return { success: false, error: "Invalid request." };

    const student = await prisma.user.findFirst({
      where: { id: parsed.data.studentId, schoolId: scope.schoolId, role: "STUDENT" },
      select: { id: true },
    });
    if (!student) return { success: false, error: "Student not found in your school." };

    await prisma.user.delete({
      where: { id: parsed.data.studentId },
    });

    revalidatePath("/dashboard/admin/students");
    revalidatePath("/dashboard/admin/users");
    return { success: true, studentId: parsed.data.studentId };
  } catch {
    return { success: false, error: "Could not delete student (associated exam records exist)." };
  }
}

// ============================================================
//  Reset Student Password
// ============================================================

export async function resetStudentPassword(raw: unknown): Promise<StudentActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = z.object({
      studentId: z.string().min(1),
      newPassword: z.string().min(6).optional(),
    }).safeParse(raw);
    if (!parsed.success) return { success: false, error: "Invalid request." };

    const student = await prisma.user.findFirst({
      where: { id: parsed.data.studentId, schoolId: scope.schoolId, role: "STUDENT" },
      select: { id: true },
    });
    if (!student) return { success: false, error: "Student not found in your school." };

    const plainPassword = parsed.data.newPassword?.trim() || randomBytes(6).toString("base64url");
    const passwordHash = await bcrypt.hash(plainPassword, 12);

    await prisma.user.update({
      where: { id: parsed.data.studentId },
      data: { passwordHash, mustChangePassword: true },
    });

    return { success: true, studentId: parsed.data.studentId, tempPassword: plainPassword };
  } catch {
    return { success: false, error: "Could not reset student password." };
  }
}

// ============================================================
//  Toggle Student Active Status
// ============================================================

export async function toggleStudentStatus(raw: unknown): Promise<StudentActionResult> {
  try {
    const scope = await resolveAdminScope((raw as { schoolId?: string })?.schoolId);
    const parsed = z.object({
      studentId: z.string().min(1),
      isActive: z.boolean(),
    }).safeParse(raw);
    if (!parsed.success) return { success: false, error: "Invalid request." };

    const student = await prisma.user.findFirst({
      where: { id: parsed.data.studentId, schoolId: scope.schoolId, role: "STUDENT" },
      select: { id: true },
    });
    if (!student) return { success: false, error: "Student not found in your school." };

    await prisma.user.update({
      where: { id: parsed.data.studentId },
      data: { isActive: parsed.data.isActive },
    });

    revalidatePath("/dashboard/admin/students");
    revalidatePath(`/dashboard/admin/students/${parsed.data.studentId}`);
    return { success: true, studentId: parsed.data.studentId };
  } catch {
    return { success: false, error: "Failed to update status." };
  }
}

