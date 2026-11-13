import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../../scope";
import { TeacherForm } from "../teacher-form";

export const metadata: Metadata = {
  title: "Add New Teacher",
  description: "Register a new teacher and assign curriculum subjects.",
};

export default async function NewTeacherPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const params = await searchParams;
  const scope = await resolveAdminScope(params.schoolId);

  const [roles, subjects] = await Promise.all([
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

  const formattedSubjects = subjects.map((s) => ({
    id: s.id,
    name: s.name,
    className: s.classLevel?.name ?? "General",
  }));

  return (
    <div className="container mx-auto py-6 max-w-6xl">
      <TeacherForm mode="create" roles={roles} subjects={formattedSubjects} />
    </div>
  );
}

