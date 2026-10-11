import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../scope";
import { normalizeStoredHeaderConfig } from "@/lib/paper-header";
import { listHeaderTemplates } from "../../papers/actions";
import { PaperHeaderClient } from "./paper-header-client";

export const metadata: Metadata = {
  title: "Paper Header Design",
  description: "Design and manage default paper headers for your school.",
};

export default async function AdminPaperHeaderPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const params = await searchParams;
  const scope = await resolveAdminScope(params.schoolId);

  const [school, templates] = await Promise.all([
    prisma.school.findUnique({
      where: { id: scope.schoolId },
      select: {
        name: true,
        logoUrl: true,
        board: true,
        address: true,
        phone: true,
        academicYear: true,
        defaultInstructions: true,
        watermarkText: true,
        headerConfig: true,
      },
    }),
    listHeaderTemplates(),
  ]);

  if (!school) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        School not found.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PaperHeaderClient
        school={{
          name: school.name,
          logoUrl: school.logoUrl ?? "",
          board: school.board,
          address: school.address ?? "",
          phone: school.phone ?? "",
          academicYear: school.academicYear ?? "",
          defaultInstructions: school.defaultInstructions ?? "",
          watermarkText: school.watermarkText ?? "",
          headerConfig: school.headerConfig ? normalizeStoredHeaderConfig(school.headerConfig) : null,
        }}
        templates={templates}
        auditSchoolId={scope.role === "SUPER_ADMIN" ? scope.schoolId : null}
      />
    </div>
  );
}
