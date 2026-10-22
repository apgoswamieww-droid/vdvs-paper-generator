import type { Metadata } from "next";
import { resolveAdminScope } from "../scope";
import { listSchoolRoles } from "./actions";
import { RolesClient } from "./roles-client";

export const metadata: Metadata = {
  title: "Roles & Permissions",
  description: "Manage staff roles and granular system permissions.",
};

export default async function AdminRolesPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const params = await searchParams;
  const scope = await resolveAdminScope(params.schoolId);
  const result = await listSchoolRoles(scope.schoolId);

  const roles = result.success && result.roles ? result.roles : [];

  return (
    <RolesClient
      roles={roles}
      schoolId={scope.schoolId}
      isAudit={scope.role === "SUPER_ADMIN"}
    />
  );
}
