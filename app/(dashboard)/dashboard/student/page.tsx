import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getStudentDashboard } from "./dashboard-data";
import { StudentDashboardClient } from "./student-dashboard-client";

export const metadata: Metadata = {
  title: "Student Dashboard — Analytics & Performance",
  description:
    "View your academic progress, upcoming exams, subject mastery, and test analytics.",
};

export default async function StudentDashboardPage() {
  const session = await requireSession();
  if (
    session.role !== "STUDENT" &&
    session.role !== "SCHOOL_ADMIN" &&
    session.role !== "SUPER_ADMIN"
  ) {
    redirect("/dashboard");
  }

  const data = await getStudentDashboard();

  return (
    <StudentDashboardClient
      data={data}
      mustChangePassword={session.mustChangePassword === true}
    />
  );
}
