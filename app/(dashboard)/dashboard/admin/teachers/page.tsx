import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../scope";
import { TeachersClient, type TeacherRow } from "./teachers-client";

export const metadata: Metadata = {
  title: "Teachers Directory",
  description: "Comprehensive faculty management, subject assignments, and teacher profiles.",
};

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const params = await searchParams;
  const scope = await resolveAdminScope(params.schoolId);

  const [rawTeachers, roles] = await Promise.all([
    prisma.user.findMany({
      where: {
        schoolId: scope.schoolId,
        role: "TEACHER",
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        isActive: true,
        schoolRoleId: true,
        schoolRole: { select: { name: true } },
        teacherProfile: {
          select: {
            employeeCode: true,
            designation: true,
            qualification: true,
            phoneNumber: true,
            experienceYears: true,
          },
        },
        assignedSubjects: {
          select: {
            subject: {
              select: { name: true },
            },
          },
        },
        _count: {
          select: {
            papers: true,
          },
        },
      },
    }),
    prisma.schoolRole.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  const teachers: TeacherRow[] = rawTeachers.map((t) => ({
    id: t.id,
    name: t.name,
    email: t.email,
    avatarUrl: t.avatarUrl,
    isActive: t.isActive,
    schoolRoleId: t.schoolRoleId,
    roleName: t.schoolRole?.name ?? null,
    employeeCode: t.teacherProfile?.employeeCode ?? null,
    designation: t.teacherProfile?.designation ?? null,
    qualification: t.teacherProfile?.qualification ?? null,
    phoneNumber: t.teacherProfile?.phoneNumber ?? null,
    experienceYears: t.teacherProfile?.experienceYears ?? 0,
    subjectNames: t.assignedSubjects.map((as) => as.subject.name),
    paperCount: t._count.papers,
  }));

  return (
    <div className="container mx-auto py-6 max-w-7xl">
      <TeachersClient teachers={teachers} roles={roles} />
    </div>
  );
}

