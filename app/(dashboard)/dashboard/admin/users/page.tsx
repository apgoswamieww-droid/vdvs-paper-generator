import { redirect } from "next/navigation";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const params = await searchParams;
  const query = params.schoolId ? `?schoolId=${encodeURIComponent(params.schoolId)}` : "";
  redirect(`/dashboard/admin/students${query}`);
}
