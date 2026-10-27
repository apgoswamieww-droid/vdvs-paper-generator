"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { readFile } from "node:fs/promises";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { sendEmail, schoolCredentialsEmail } from "@/lib/email";
import type { EmailResult } from "@/lib/email";
import { Medium, type PlanTier, type School, type SchoolBoard, type UserRole } from "@prisma/client";
import {
  parseSchoolPlanConfig,
  parseWhiteLabelConfig,
  type SchoolPlanConfig,
  type SchoolWhiteLabelConfig,
} from "@/lib/plans";

// ============================================================
//  SUPER ADMIN — Platform-level Server Actions
//
//  Isolation rules:
//  • Every action below calls requireSuperAdmin() first, so only
//    SUPER_ADMIN sessions can reach them.
//  • Queries intentionally do NOT filter by schoolId — the super
//    admin views all tenants. Tenant-scoped queries (school admin,
//    teacher, student) all live behind requireSession() which is
//    rejected for SUPER_ADMIN by design.
// ============================================================

const PLAN_TIERS = ["FREE", "STARTER", "PRO", "ENTERPRISE"] as const;

const onboardSchema = z.object({
  name: z.string().trim().min(2, "School name must be at least 2 characters.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,49}$/, "Slug can only contain lowercase letters, numbers and hyphens.")
    .or(z.literal("")),
  adminName: z.string().trim().min(2, "Admin name must be at least 2 characters.").max(80),
  adminEmail: z.string().toLowerCase().trim().email("Enter a valid email address."),
  planTier: z.enum(PLAN_TIERS).default("FREE"),
  autoCreateClasses: z.boolean().default(true),
});

export type SchoolRow = {
  id: string;
  name: string;
  slug: string;
  planTier: PlanTier;
  isActive: boolean;
  createdAt: Date;
  teachers: number;
  students: number;
  planConfig?: SchoolPlanConfig;
  whiteLabelConfig?: SchoolWhiteLabelConfig;
};

export type OnboardResult = {
  success: boolean;
  error?: string;
  school?: { id: string; name: string; slug: string; planTier: PlanTier };
  credentials?: { email: string; password: string };
  emailStatus?: EmailResult["status"];
  emailReason?: string;
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base || "school";
  let counter = 2;
  while (await prisma.school.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${counter++}`;
  }
  return slug;
}

// ─────────────────────────────────────────────────────────
//  Platform analytics — global, cross-tenant
// ─────────────────────────────────────────────────────────
export async function getPlatformStats() {
  await requireSuperAdmin();

  const [totalSchools, activeSchools, totalQuestions, totalPapers, publishedPapers, userCounts] =
    await Promise.all([
      prisma.school.count(),
      prisma.school.count({ where: { isActive: true } }),
      prisma.question.count(),
      prisma.paper.count(),
      prisma.paper.count({ where: { status: "PUBLISHED" } }),
      prisma.user.groupBy({
        by: ["role"],
        where: { role: { in: ["TEACHER", "STUDENT"] } },
        _count: { _all: true },
      }),
    ]);

  const teachers = userCounts.find((r) => r.role === "TEACHER")?._count._all ?? 0;
  const students = userCounts.find((r) => r.role === "STUDENT")?._count._all ?? 0;

  return {
    totalSchools,
    activeSchools,
    suspendedSchools: totalSchools - activeSchools,
    totalQuestions,
    totalPapers,
    publishedPapers,
    totalTeachers: teachers,
    totalStudents: students,
  };
}

// ─────────────────────────────────────────────────────────
//  Schools management table — all tenants
// ─────────────────────────────────────────────────────────
export async function listAllSchools(): Promise<SchoolRow[]> {
  await requireSuperAdmin();

  const [schools, userCounts] = await Promise.all([
    prisma.school.findMany({
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        planTier: true,
        isActive: true,
        createdAt: true,
        planConfig: true,
        whiteLabelConfig: true,
      },
    }),
    prisma.user.groupBy({
      by: ["schoolId", "role"],
      where: { role: { in: ["TEACHER", "STUDENT"] } },
      _count: { _all: true },
    }),
  ]);

  const bySchoolRole = new Map<string, { teachers: number; students: number }>();
  for (const row of userCounts) {
    const entry = bySchoolRole.get(row.schoolId) ?? { teachers: 0, students: 0 };
    if (row.role === "TEACHER") entry.teachers = row._count._all;
    if (row.role === "STUDENT") entry.students = row._count._all;
    bySchoolRole.set(row.schoolId, entry);
  }

  return schools.map((s) => {
    const counts = bySchoolRole.get(s.id) ?? { teachers: 0, students: 0 };
    return {
      ...s,
      planConfig: parseSchoolPlanConfig(s.planConfig),
      whiteLabelConfig: parseWhiteLabelConfig(s.whiteLabelConfig),
      teachers: counts.teachers,
      students: counts.students,
    };
  });
}

// ─────────────────────────────────────────────────────────
//  Onboard a new school tenant
//  Creates: School → default ClassLevels → first SCHOOL_ADMIN
// ─────────────────────────────────────────────────────────
export async function onboardSchool(raw: unknown): Promise<OnboardResult> {
  try {
    await requireSuperAdmin();
    // The super admin session may be a NextAuth job — intentionally not tenant-scoped.
  } catch {
    return { success: false, error: "Forbidden: super admin access only." };
  }

  const parsed = onboardSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const input = parsed.data;
  const planTier: PlanTier = input.planTier;

  const emailTaken = await prisma.user.findUnique({
    where: { email: input.adminEmail },
    select: { id: true },
  });
  if (emailTaken) {
    return { success: false, error: `The email "${input.adminEmail}" is already registered on another account.` };
  }

  const slug = await uniqueSlug(input.slug || slugify(input.name));
  const password = randomBytes(6).toString("base64url"); // 8-char alphanumeric
  const passwordHash = await bcrypt.hash(password, 12);

  const defaultClasses = ["Std 6", "Std 7", "Std 8", "Std 9", "Std 10", "Std 11", "Std 12"];

  try {
    const school = await prisma.$transaction(async (tx) => {
      const createdSchool = await tx.school.create({
        data: {
          name: input.name,
          slug,
          planTier,
          isActive: true,
        },
      });

      if (input.autoCreateClasses) {
        await tx.classLevel.createMany({
          data: defaultClasses.map((name, i) => ({
            name,
            order: i,
            schoolId: createdSchool.id,
          })),
        });
      }

      await tx.user.create({
        data: {
          name: input.adminName,
          email: input.adminEmail,
          passwordHash,
          role: "SCHOOL_ADMIN" as UserRole,
          schoolId: createdSchool.id,
          isActive: true,
        },
      });

      return createdSchool;
    }, { maxWait: 15000, timeout: 60000 });

    revalidatePath("/dashboard/super-admin");

    const email = await sendEmail({
      ...schoolCredentialsEmail({
        schoolName: school.name,
        adminName: input.adminName,
        email: input.adminEmail,
        password,
      }),
      to: input.adminEmail,
    });

    return {
      success: true,
      school: { id: school.id, name: school.name, slug: school.slug, planTier: school.planTier },
      credentials: { email: input.adminEmail, password },
      emailStatus: email.status,
      emailReason: email.status === "sent" ? undefined : email.reason,
    };
  } catch (err: any) {
    console.error("[onboardSchool error]:", err);
    return { success: false, error: err?.message || "Could not onboard the school. Please try again." };
  }
}

// ─────────────────────────────────────────────────────────
//  Suspend / activate a tenant school
// ─────────────────────────────────────────────────────────
export async function setSchoolStatus(input: { schoolId: string; isActive: boolean }) {
  try {
    await requireSuperAdmin();
  } catch {
    return { success: false, error: "Forbidden: super admin access only." };
  }

  if (!input.schoolId || typeof input.isActive !== "boolean") {
    return { success: false, error: "Invalid request." };
  }

  try {
    const school: School = await prisma.school.update({
      where: { id: input.schoolId },
      data: { isActive: input.isActive },
    });
    revalidatePath("/dashboard/super-admin");
    return { success: true, schoolId: school.id, isActive: school.isActive };
  } catch (err: any) {
    console.error("[setSchoolStatus error]:", err);
    return { success: false, error: err?.message || "Could not update the school." };
  }
}

// ─────────────────────────────────────────────────────────
//  School detail — full tenant + usage numbers, for the
//  super-admin "View" dialog
// ─────────────────────────────────────────────────────────
export type SchoolDetail = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  planTier: PlanTier;
  isActive: boolean;
  board: SchoolBoard;
  academicYear: string | null;
  watermarkText: string | null;
  defaultInstructions: string | null;
  allowSelfRegistration: boolean;
  teacherCanEdit: boolean;
  mediums: Medium[];
  createdAt: Date;
  updatedAt: Date;
  counts: {
    teachers: number;
    students: number;
    admins: number;
    classes: number;
    subjects: number;
    papers: number;
    questions: number;
    assignments: number;
  };
  adminUsers: Array<{
    id: string;
    name: string | null;
    email: string;
    isActive: boolean;
    createdAt: Date;
  }>;
  subscription: {
    planTier: PlanTier;
    status: string;
    currentPeriodEnd: Date | null;
  } | null;
  planConfig: SchoolPlanConfig | null;
  whiteLabelConfig: SchoolWhiteLabelConfig | null;
};

export async function getSchoolDetail(schoolId: string): Promise<SchoolDetail | null> {
  try {
    await requireSuperAdmin();
  } catch {
    return null;
  }

  if (!schoolId) return null;

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    include: { subscription: true },
  });
  if (!school) return null;

  const [roleCounts, classes, subjects, papers, questions, assignments, adminUsers] =
    await Promise.all([
      prisma.user.groupBy({
        by: ["role"],
        where: { schoolId },
        _count: { _all: true },
      }),
      prisma.classLevel.count({ where: { schoolId } }),
      prisma.subject.count({ where: { schoolId } }),
      prisma.paper.count({ where: { schoolId } }),
      prisma.question.count({ where: { schoolId } }),
      prisma.paperAssignment.count({ where: { schoolId } }),
      prisma.user.findMany({
        where: { schoolId, role: "SCHOOL_ADMIN" },
        select: { id: true, name: true, email: true, isActive: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

  const countFor = (role: "TEACHER" | "STUDENT" | "SCHOOL_ADMIN") =>
    roleCounts.find((r) => r.role === role)?._count._all ?? 0;

  return {
    id: school.id,
    name: school.name,
    slug: school.slug,
    logoUrl: school.logoUrl,
    address: school.address,
    phone: school.phone,
    website: school.website,
    planTier: school.planTier,
    isActive: school.isActive,
    board: school.board,
    academicYear: school.academicYear,
    watermarkText: school.watermarkText,
    defaultInstructions: school.defaultInstructions,
    allowSelfRegistration: school.allowSelfRegistration,
    teacherCanEdit: school.teacherCanEdit,
    mediums: school.mediums,
    createdAt: school.createdAt,
    updatedAt: school.updatedAt,
    counts: {
      teachers: countFor("TEACHER"),
      students: countFor("STUDENT"),
      admins: countFor("SCHOOL_ADMIN"),
      classes,
      subjects,
      papers,
      questions,
      assignments,
    },
    adminUsers,
    subscription: school.subscription
      ? {
          planTier: school.subscription.planTier,
          status: school.subscription.status,
          currentPeriodEnd: school.subscription.currentPeriodEnd,
        }
      : null,
    planConfig: parseSchoolPlanConfig(school.planConfig),
    whiteLabelConfig: parseWhiteLabelConfig(school.whiteLabelConfig),
  };
}

// ─────────────────────────────────────────────────────────
//  Edit a school tenant — the super-admin "Edit" dialog
// ─────────────────────────────────────────────────────────
const BOARDS = ["GSEB", "CBSE"] as const;
const MEDIUMS = ["ENGLISH", "GUJARATI", "HINDI"] as const;

const updateSchoolSchema = z.object({
  id: z.string().min(1, "School id is required."),
  name: z.string().trim().min(2, "School name must be at least 2 characters.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,49}$/, "Slug can only contain lowercase letters, numbers and hyphens."),
  logoUrl: z.string().trim().max(4000000).nullish(), // URLs or self-uploaded data-URLs
  address: z.string().trim().max(300).nullish(),
  phone: z.string().trim().max(40).nullish(),
  website: z.string().trim().max(200).nullish(),
  planTier: z.enum(PLAN_TIERS),
  isActive: z.boolean(),
  board: z.enum(BOARDS),
  academicYear: z.string().trim().max(20).nullish(),
  watermarkText: z.string().trim().max(100).nullish(),
  defaultInstructions: z.string().trim().max(5000).nullish(),
  allowSelfRegistration: z.boolean(),
  teacherCanEdit: z.boolean(),
  mediums: z.array(z.enum(MEDIUMS)).min(1, "Select at least one medium."),
  adminEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .nullish()
    .or(z.literal("")),
});

export type UpdateSchoolResult = {
  success: boolean;
  error?: string;
  school?: { id: string; name: string; slug: string };
};

export async function updateSchool(raw: unknown): Promise<UpdateSchoolResult> {
  try {
    await requireSuperAdmin();
  } catch {
    return { success: false, error: "Forbidden: super admin access only." };
  }

  const parsed = updateSchoolSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const input = parsed.data;

  try {
    const existing = await prisma.school.findUnique({
      where: { id: input.id },
      select: { id: true, slug: true },
    });
    if (!existing) {
      return { success: false, error: "School not found." };
    }

    if (existing.slug !== input.slug) {
      const collision = await prisma.school.findUnique({
        where: { slug: input.slug },
        select: { id: true },
      });
      if (collision) {
        return { success: false, error: `The subdomain "${input.slug}" is already taken.` };
      }
    }

    const adminEmail =
      input.adminEmail && input.adminEmail.trim()
        ? input.adminEmail.trim().toLowerCase()
        : undefined;

    const primaryAdmin =
      adminEmail !== undefined
        ? await prisma.user.findFirst({
            where: { schoolId: input.id, role: "SCHOOL_ADMIN" },
            orderBy: { createdAt: "asc" },
            select: { id: true, email: true },
          })
        : null;

    if (adminEmail !== undefined && !primaryAdmin) {
      return {
        success: false,
        error: "This school has no admin account yet, so its email can't be edited.",
      };
    }

    if (primaryAdmin && adminEmail !== undefined && adminEmail !== primaryAdmin.email) {
      const taken = await prisma.user.findUnique({
        where: { email: adminEmail },
        select: { id: true },
      });
      if (taken && taken.id !== primaryAdmin.id) {
        return {
          success: false,
          error: `The email "${adminEmail}" is already registered on another account.`,
        };
      }
    }

    const school = await prisma.$transaction(
      async (tx) => {
        const updated = await tx.school.update({
          where: { id: input.id },
          data: {
            name: input.name,
            slug: input.slug,
            logoUrl: input.logoUrl || null,
            address: input.address || null,
            phone: input.phone || null,
            website: input.website || null,
            planTier: input.planTier,
            isActive: input.isActive,
            board: input.board,
            academicYear: input.academicYear || null,
            watermarkText: input.watermarkText || null,
            defaultInstructions: input.defaultInstructions || null,
            allowSelfRegistration: input.allowSelfRegistration,
            teacherCanEdit: input.teacherCanEdit,
            mediums: input.mediums,
          },
        });

        if (primaryAdmin && adminEmail !== undefined && adminEmail !== primaryAdmin.email) {
          await tx.user.update({
            where: { id: primaryAdmin.id },
            data: { email: adminEmail },
          });
        }

        return updated;
      },
      { maxWait: 15000, timeout: 60000 }
    );

    revalidatePath("/dashboard/super-admin");
    return { success: true, school: { id: school.id, name: school.name, slug: school.slug } };
  } catch (err: any) {
    console.error("[updateSchool error]:", err);
    return { success: false, error: err?.message || "Could not update the school." };
  }
}

// ─────────────────────────────────────────────────────────
//  Update School-Specific Plan Overrides & Module Access
// ─────────────────────────────────────────────────────────
export async function updateSchoolPlan(input: {
  schoolId: string;
  planTier: PlanTier;
  planConfig: SchoolPlanConfig;
}) {
  try {
    await requireSuperAdmin();
  } catch {
    return { success: false, error: "Forbidden: super admin access only." };
  }

  if (!input.schoolId) return { success: false, error: "School ID is required." };

  try {
    await prisma.school.update({
      where: { id: input.schoolId },
      data: {
        planTier: input.planTier,
        planConfig: input.planConfig as any,
      },
    });

    revalidatePath("/dashboard/super-admin");
    return { success: true };
  } catch {
    return { success: false, error: "Could not update the school plan." };
  }
}

// ─────────────────────────────────────────────────────────
//  Update School White-Labeling Configuration
// ─────────────────────────────────────────────────────────
export async function updateSchoolWhiteLabel(input: {
  schoolId: string;
  whiteLabelConfig: SchoolWhiteLabelConfig;
}) {
  try {
    await requireSuperAdmin();
  } catch {
    return { success: false, error: "Forbidden: super admin access only." };
  }

  if (!input.schoolId) return { success: false, error: "School ID is required." };

  try {
    await prisma.school.update({
      where: { id: input.schoolId },
      data: {
        whiteLabelConfig: input.whiteLabelConfig as any,
      },
    });

    revalidatePath("/dashboard/super-admin");
    return { success: true };
  } catch {
    return { success: false, error: "Could not update white-labeling configuration." };
  }
}

// ─────────────────────────────────────────────────────────
//  Seed NCERT Science Curriculum into a Specific School
//  (Strictly scoped to schoolId, fully idempotent)
// ─────────────────────────────────────────────────────────

type JsonTopic = { name: string };
type JsonChapter = { name: string; topics: JsonTopic[] };
type JsonSubject = { name: string; medium: string; chapters: JsonChapter[] };
type JsonStandard = { standard: string; stream?: string; subjects: JsonSubject[] };

let cachedNcertData: JsonStandard[] | null = null;

async function loadNcertScienceData(): Promise<JsonStandard[]> {
  if (cachedNcertData) return cachedNcertData;
  const filePath = path.join(process.cwd(), "ncert_science_seeder.json");
  const raw = await readFile(filePath, "utf-8");
  const data = JSON.parse(raw);
  if (!Array.isArray(data)) {
    throw new Error("ncert_science_seeder.json must contain an array of standards.");
  }
  cachedNcertData = data as JsonStandard[];
  return cachedNcertData;
}

function normalizeCurriculumStandard(raw: string): string {
  return raw.replace(/-/g, " ").trim();
}

function toCurriculumMedium(raw: string): Medium {
  const m = raw.trim().toLowerCase();
  if (m === "gujarati") return Medium.GUJARATI;
  if (m === "english") return Medium.ENGLISH;
  throw new Error(`Unsupported medium "${raw}" — expected English or Gujarati.`);
}

function getGradeOrder(name: string): number | null {
  const m = name.match(/\d+/);
  const n = m ? Number.parseInt(m[0], 10) : NaN;
  return Number.isFinite(n) ? n : null;
}

function buildSubjectKey(classLevelId: string, name: string, medium: Medium): string {
  return `${classLevelId}$${name}$${medium}`;
}

function slugCurriculumSubjectCode(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
}

function buildChapterKey(subjectId: string, name: string): string {
  return `${subjectId}$${name}`;
}

function buildTopicKey(chapterId: string, name: string): string {
  return `${chapterId}$${name}`;
}

export type SeedCurriculumResult = {
  success: boolean;
  error?: string;
  message?: string;
  schoolName?: string;
  alreadySeeded?: boolean;
  stats?: {
    classesCreated: number;
    subjectsCreated: number;
    chaptersCreated: number;
    topicsCreated: number;
    totalClasses: number;
    totalSubjects: number;
  };
};

export async function seedSchoolCurriculum(input: {
  schoolId: string;
}): Promise<SeedCurriculumResult> {
  try {
    await requireSuperAdmin();
  } catch {
    return { success: false, error: "Forbidden: Super Admin access only." };
  }

  if (!input.schoolId) {
    return { success: false, error: "School ID is required." };
  }

  const school = await prisma.school.findUnique({
    where: { id: input.schoolId },
    select: { id: true, name: true, slug: true },
  });

  if (!school) {
    return { success: false, error: "School not found." };
  }

  let data: JsonStandard[];
  try {
    data = await loadNcertScienceData();
  } catch (err: any) {
    return {
      success: false,
      error: `Could not load ncert_science_seeder.json: ${err?.message || "File error"}`,
    };
  }

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        // ──────────────────────────────────────────────
        // 1. ClassLevels for this school
        // ──────────────────────────────────────────────
        const classNames = data.map((e) => normalizeCurriculumStandard(e.standard));
        const existingClasses = await tx.classLevel.findMany({
          where: { schoolId: school.id },
          select: { id: true, name: true, order: true },
        });
        const classByName = new Map(existingClasses.map((c) => [c.name, c]));
        const maxOrder = existingClasses.reduce((max, c) => Math.max(max, c.order), 0);

        const missingClassNames = classNames.filter((n) => !classByName.has(n));
        const createdClasses = missingClassNames.length
          ? await tx.classLevel.createManyAndReturn({
              data: missingClassNames.map((name, idx) => ({
                name,
                order: getGradeOrder(name) ?? maxOrder + idx + 1,
                schoolId: school.id,
              })),
            })
          : [];

        const classIdByName = new Map<string, string>();
        for (const c of existingClasses) classIdByName.set(c.name, c.id);
        for (const c of createdClasses) classIdByName.set(c.name, c.id);

        // ──────────────────────────────────────────────
        // 2. Subjects for this school
        // ──────────────────────────────────────────────
        const existingSubjects = await tx.subject.findMany({
          where: { schoolId: school.id },
          select: { id: true, name: true, medium: true, classLevelId: true, code: true },
        });
        const subjectIdByKey = new Map<string, string>();
        for (const s of existingSubjects) {
          subjectIdByKey.set(buildSubjectKey(s.classLevelId, s.name, s.medium), s.id);
        }

        // Bilingual pair codes: English and Gujarati pairs share the same code
        const codeByKey = new Map<string, string>();
        const usedCodeByClass = new Map<string, Set<string>>();
        for (const entry of data) {
          const classId = classIdByName.get(normalizeCurriculumStandard(entry.standard));
          if (!classId) continue;
          const used = usedCodeByClass.get(classId) ?? new Set<string>();
          usedCodeByClass.set(classId, used);
          for (let i = 0; i + 1 < entry.subjects.length; i += 2) {
            const en = entry.subjects[i];
            const guj = entry.subjects[i + 1];
            if (en.medium !== "English" || guj.medium !== "Gujarati") continue;
            const base = slugCurriculumSubjectCode(en.name);
            let code = base;
            for (let n = 2; used.has(code); n++) code = `${base.slice(0, 17)}-${n}`;
            used.add(code);
            codeByKey.set(buildSubjectKey(classId, en.name, Medium.ENGLISH), code);
            codeByKey.set(buildSubjectKey(classId, guj.name, Medium.GUJARATI), code);
          }
        }

        // Backfill missing pair codes on any existing subjects
        for (const s of existingSubjects) {
          const code = codeByKey.get(buildSubjectKey(s.classLevelId, s.name, s.medium));
          if (code && s.code !== code) {
            await tx.subject.update({ where: { id: s.id }, data: { code } });
          }
        }

        const missingSubjects: Array<{
          classLevelId: string;
          name: string;
          medium: Medium;
          code: string | null;
          schoolId: string;
        }> = [];

        for (const entry of data) {
          const classId = classIdByName.get(normalizeCurriculumStandard(entry.standard));
          if (!classId) continue;
          for (const sub of entry.subjects) {
            const medium = toCurriculumMedium(sub.medium);
            const key = buildSubjectKey(classId, sub.name, medium);
            if (!subjectIdByKey.has(key)) {
              missingSubjects.push({
                classLevelId: classId,
                name: sub.name,
                medium,
                code: codeByKey.get(key) ?? null,
                schoolId: school.id,
              });
            }
          }
        }

        const createdSubjects = missingSubjects.length
          ? await tx.subject.createManyAndReturn({
              data: missingSubjects,
            })
          : [];

        for (const s of createdSubjects) {
          subjectIdByKey.set(buildSubjectKey(s.classLevelId, s.name, s.medium), s.id);
        }

        // ──────────────────────────────────────────────
        // 3. Chapters
        // ──────────────────────────────────────────────
        const subjectIds = [...subjectIdByKey.values()];
        const existingChapters = await tx.chapter.findMany({
          where: { subjectId: { in: subjectIds } },
          select: { id: true, name: true, subjectId: true },
        });
        const chapterIdByKey = new Map<string, string>();
        for (const c of existingChapters) {
          chapterIdByKey.set(buildChapterKey(c.subjectId, c.name), c.id);
        }

        const missingChapters: Array<{
          subjectId: string;
          name: string;
          order: number;
          medium: Medium;
        }> = [];

        for (const entry of data) {
          const classId = classIdByName.get(normalizeCurriculumStandard(entry.standard));
          if (!classId) continue;
          for (const sub of entry.subjects) {
            const medium = toCurriculumMedium(sub.medium);
            const subjectId = subjectIdByKey.get(buildSubjectKey(classId, sub.name, medium));
            if (!subjectId) continue;
            sub.chapters.forEach((ch, idx) => {
              const key = buildChapterKey(subjectId, ch.name);
              if (!chapterIdByKey.has(key)) {
                missingChapters.push({
                  subjectId,
                  name: ch.name,
                  order: idx + 1,
                  medium,
                });
              }
            });
          }
        }

        const createdChapters = missingChapters.length
          ? await tx.chapter.createManyAndReturn({
              data: missingChapters,
            })
          : [];

        for (const c of createdChapters) {
          chapterIdByKey.set(buildChapterKey(c.subjectId, c.name), c.id);
        }

        // ──────────────────────────────────────────────
        // 4. Topics
        // ──────────────────────────────────────────────
        const chapterIds = [...chapterIdByKey.values()];
        const existingTopics = await tx.topic.findMany({
          where: { chapterId: { in: chapterIds } },
          select: { id: true, name: true, chapterId: true },
        });
        const existingTopicKeys = new Set(
          existingTopics.map((t) => buildTopicKey(t.chapterId, t.name))
        );

        const missingTopics: Array<{ chapterId: string; name: string; order: number }> = [];
        for (const entry of data) {
          const classId = classIdByName.get(normalizeCurriculumStandard(entry.standard));
          if (!classId) continue;
          for (const sub of entry.subjects) {
            const medium = toCurriculumMedium(sub.medium);
            const subjectId = subjectIdByKey.get(buildSubjectKey(classId, sub.name, medium));
            if (!subjectId) continue;
            for (const ch of sub.chapters) {
              const chapterId = chapterIdByKey.get(buildChapterKey(subjectId, ch.name));
              if (!chapterId) continue;
              ch.topics.forEach((t, idx) => {
                const key = buildTopicKey(chapterId, t.name);
                if (!existingTopicKeys.has(key)) {
                  missingTopics.push({ chapterId, name: t.name, order: idx + 1 });
                  existingTopicKeys.add(key);
                }
              });
            }
          }
        }

        const createdTopicsCount = missingTopics.length;
        if (missingTopics.length > 0) {
          await tx.topic.createMany({ data: missingTopics });
        }

        const classesCreated = createdClasses.length;
        const subjectsCreated = createdSubjects.length;
        const chaptersCreated = createdChapters.length;
        const topicsCreated = createdTopicsCount;

        const isAlreadySeeded =
          classesCreated === 0 &&
          subjectsCreated === 0 &&
          chaptersCreated === 0 &&
          topicsCreated === 0;

        return {
          classesCreated,
          subjectsCreated,
          chaptersCreated,
          topicsCreated,
          totalClasses: existingClasses.length + classesCreated,
          totalSubjects: existingSubjects.length + subjectsCreated,
          isAlreadySeeded,
        };
      },
      { maxWait: 20000, timeout: 120000 }
    );

    revalidatePath("/dashboard/super-admin");

    if (result.isAlreadySeeded) {
      return {
        success: true,
        alreadySeeded: true,
        schoolName: school.name,
        message: `Curriculum is already fully seeded for "${school.name}". All standards, subjects, chapters, and topics are up-to-date!`,
        stats: result,
      };
    }

    return {
      success: true,
      alreadySeeded: false,
      schoolName: school.name,
      message: `Successfully seeded NCERT Science curriculum into "${school.name}"! Created ${result.classesCreated} classes, ${result.subjectsCreated} subjects, ${result.chaptersCreated} chapters, and ${result.topicsCreated} topics.`,
      stats: result,
    };
  } catch (error: any) {
    console.error("Failed to seed school curriculum:", error);
    return {
      success: false,
      error: error?.message || "Failed to seed curriculum into school.",
    };
  }
}