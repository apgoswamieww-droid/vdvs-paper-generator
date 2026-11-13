import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../../scope";
import { StudentForm } from "../student-form";

export const metadata: Metadata = {
  title: "New Student Registration",
  description: "Enroll a new student into the school management system.",
};

export default async function NewStudentPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const params = await searchParams;
  const scope = await resolveAdminScope(params.schoolId);

  const classes = await prisma.classLevel.findMany({
    where: { schoolId: scope.schoolId },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });

  return (
    <div className="container mx-auto py-6 max-w-6xl">
      <StudentForm mode="create" classes={classes} />
    </div>
  );
}

