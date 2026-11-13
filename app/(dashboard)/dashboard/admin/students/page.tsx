import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../scope";
import { StudentsClient, type StudentRow } from "./students-client";

export const metadata: Metadata = {
  title: "Students Directory",
  description: "Comprehensive student management system and enrollment registry.",
};

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const params = await searchParams;
  const scope = await resolveAdminScope(params.schoolId);

  const [rawStudents, classes, school] = await Promise.all([
    prisma.user.findMany({
      where: {
        schoolId: scope.schoolId,
        role: "STUDENT",
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        isActive: true,
        classLevelId: true,
        classLevel: {
          select: { name: true },
        },
        studentProfile: {
          select: {
            admissionNumber: true,
            rollNumber: true,
            section: true,
            gender: true,
            bloodGroup: true,
            category: true,
            fatherName: true,
            fatherPhone: true,
            motherName: true,
            phoneNumber: true,
          },
        },
      },
    }),
    prisma.classLevel.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.school.findUnique({
      where: { id: scope.schoolId },
      select: { name: true },
    }),
  ]);

  const students: StudentRow[] = rawStudents.map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    avatarUrl: s.avatarUrl,
    isActive: s.isActive,
    classLevelId: s.classLevelId,
    className: s.classLevel?.name ?? null,
    admissionNumber: s.studentProfile?.admissionNumber ?? null,
    rollNumber: s.studentProfile?.rollNumber ?? null,
    section: s.studentProfile?.section ?? null,
    gender: s.studentProfile?.gender ?? null,
    bloodGroup: s.studentProfile?.bloodGroup ?? null,
    category: s.studentProfile?.category ?? null,
    fatherName: s.studentProfile?.fatherName ?? null,
    fatherPhone: s.studentProfile?.fatherPhone ?? null,
    motherName: s.studentProfile?.motherName ?? null,
    phoneNumber: s.studentProfile?.phoneNumber ?? null,
  }));

  return (
    <div className="container mx-auto py-6 max-w-7xl">
      <StudentsClient
        students={students}
        classes={classes}
        schoolName={school?.name ?? "School"}
      />
    </div>
  );
}

