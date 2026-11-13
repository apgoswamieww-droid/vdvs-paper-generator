import type { Metadata } from "next";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../../../scope";
import { StudentForm } from "../../student-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const student = await prisma.user.findUnique({
    where: { id },
    select: { name: true, email: true },
  });
  return {
    title: student ? `Edit ${student.name || student.email} - Student` : "Edit Student",
  };
}

export default async function EditStudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const { id } = await params;
  const queryParams = await searchParams;
  const scope = await resolveAdminScope(queryParams.schoolId);

  const [student, classes] = await Promise.all([
    prisma.user.findFirst({
      where: { id, schoolId: scope.schoolId, role: "STUDENT" },
      include: {
        studentProfile: true,
      },
    }),
    prisma.classLevel.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  if (!student) {
    notFound();
  }

  return (
    <div className="container mx-auto py-6 max-w-6xl">
      <StudentForm mode="edit" classes={classes} initialData={student} />
    </div>
  );
}

