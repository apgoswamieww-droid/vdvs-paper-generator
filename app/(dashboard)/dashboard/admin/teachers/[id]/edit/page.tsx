import type { Metadata } from "next";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../../../scope";
import { TeacherForm } from "../../teacher-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const teacher = await prisma.user.findUnique({
    where: { id },
    select: { name: true, email: true },
  });
  return {
    title: teacher ? `Edit ${teacher.name || teacher.email} - Faculty` : "Edit Teacher",
  };
}

export default async function EditTeacherPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const { id } = await params;
  const queryParams = await searchParams;
  const scope = await resolveAdminScope(queryParams.schoolId);

  const [teacher, roles, subjects] = await Promise.all([
    prisma.user.findFirst({
      where: { id, schoolId: scope.schoolId, role: "TEACHER" },
      include: {
        teacherProfile: true,
        assignedSubjects: {
          select: { subjectId: true },
        },
      },
    }),
    prisma.schoolRole.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      select: { id: true, name: true, description: true },
    }),
    prisma.subject.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        classLevel: { select: { name: true } },
      },
    }),
  ]);

  if (!teacher) {
    notFound();
  }

  const formattedSubjects = subjects.map((s) => ({
    id: s.id,
    name: s.name,
    className: s.classLevel?.name ?? "General",
  }));

  const initialData = {
    id: teacher.id,
    name: teacher.name,
    email: teacher.email,
    avatarUrl: teacher.avatarUrl,
    schoolRoleId: teacher.schoolRoleId,
    isActive: teacher.isActive,
    assignedSubjectIds: teacher.assignedSubjects.map((as) => as.subjectId),
    teacherProfile: teacher.teacherProfile,
  };

  return (
    <div className="container mx-auto py-6 max-w-6xl">
      <TeacherForm
        mode="edit"
        roles={roles}
        subjects={formattedSubjects}
        initialData={initialData}
      />
    </div>
  );
}

