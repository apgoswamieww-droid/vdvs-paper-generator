import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  GraduationCap,
  FileText,
  HelpCircle,
  FolderTree,
  ClipboardList,
  Sparkles,
  Plus,
  ArrowRight,
  TrendingUp,
  Layers,
  PenLine,
  Building2,
  ClipboardCheck,
  ArrowUpRight,
} from "lucide-react";
import { requireSession } from "@/lib/session";
import { formatDateISO } from "@/lib/utils";
import { getAdminDashboard } from "./admin/dashboard-data";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "School overview — staff, papers, question bank and analytics.",
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  DRAFT: "bg-warning-subtle text-warning-emphasis border border-warning-subtle",
  PUBLISHED: "bg-success-subtle text-success-emphasis border border-success-subtle",
  ARCHIVED: "bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle",
  SCHEDULED: "bg-info-subtle text-info-emphasis border border-info-subtle",
  ACTIVE: "bg-success-subtle text-success-emphasis border border-success-subtle",
  CLOSED: "bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle",
};

const PAPER_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export default async function DashboardPage() {
  const session = await requireSession();

  if (session.role !== "SCHOOL_ADMIN") {
    if (session.role === "TEACHER") redirect("/dashboard/teacher");
    if (session.role === "STUDENT") redirect("/dashboard/student");
    if (session.role === "SUPER_ADMIN") redirect("/dashboard/super-admin");
    redirect("/login");
  }

  const data = await getAdminDashboard();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const maxGrowth = Math.max(1, ...data.growth.map((g) => g.teachers + g.students));
  const totalPapers = data.stats.papers || 1;
  const aiTotal = data.aiApprovedTotal + data.aiRejectedTotal + data.pendingAiQuestions;

  const stats = [
    {
      label: "Total Teachers",
      value: data.stats.teachers,
      sub: "Active faculty",
      icon: Users,
      href: "/dashboard/admin/teachers",
      iconBg: "rgba(79, 70, 229, 0.12)",
      iconColor: "#4f46e5",
    },
    {
      label: "Total Students",
      value: data.stats.students,
      sub: "Enrolled learners",
      icon: GraduationCap,
      href: "/dashboard/admin/students",
      iconBg: "rgba(16, 185, 129, 0.12)",
      iconColor: "#10b981",
    },
    {
      label: "Exam Papers",
      value: data.stats.papers,
      sub: "Created assessments",
      icon: FileText,
      href: "/dashboard/papers",
      iconBg: "rgba(245, 158, 11, 0.14)",
      iconColor: "#d97706",
    },
    {
      label: "Question Bank",
      value: data.stats.questions,
      sub: "Verified items",
      icon: HelpCircle,
      href: "/dashboard/questions",
      iconBg: "rgba(14, 165, 233, 0.12)",
      iconColor: "#0284c7",
    },
  ];

  return (
    <div className="d-flex flex-column gap-4">
      {/* Executive Welcome Hero */}
      <div className="saas-hero-banner p-4 p-lg-5">
        <div className="row align-items-center g-3">
          <div className="col-12 col-lg-8">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="badge rounded-pill bg-white bg-opacity-10 text-white border border-white border-opacity-25 px-3 py-1 fw-semibold d-inline-flex align-items-center gap-1">
                <Building2 size={13} />
                {data.planTier} Plan
              </span>
              <span className="small text-white text-opacity-75">
                {data.schoolName}
              </span>
            </div>
            <h1 className="h2 fw-bold mb-1 text-white">
              {greeting}, {data.adminName}
            </h1>
            <p className="mb-0 text-white text-opacity-75 small">
              Managing {data.classCount} classes &middot; {data.subjectCount} subjects &middot;{" "}
              {data.activeAssignments} active exam{data.activeAssignments === 1 ? "" : "s"}
            </p>
          </div>
          <div className="col-12 col-lg-4 d-flex justify-content-lg-end align-items-center gap-2 flex-wrap">
            <Link
              href="/dashboard/questions"
              className="btn btn-outline-light btn-sm px-3 py-2 fw-semibold"
            >
              <HelpCircle size={16} />
              <span>Question Bank</span>
            </Link>
            <Link
              href="/dashboard/papers/new"
              className="btn btn-light btn-sm px-3 py-2 fw-bold shadow-sm"
              style={{ color: "#4f46e5" }}
            >
              <Plus size={16} />
              <span>Create Paper</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="row g-3 g-lg-4">
        {stats.map((s) => (
          <div key={s.label} className="col-12 col-sm-6 col-xl-3">
            <Link href={s.href} className="d-block h-100 text-decoration-none">
              <Card className="saas-stat-card h-100">
                <CardContent className="p-4">
                  <div className="d-flex align-items-start justify-content-between gap-3">
                    <div>
                      <p className="small fw-semibold text-body-secondary mb-1">{s.label}</p>
                      <h2 className="display-6 fw-bold mb-1 text-body">{s.value}</h2>
                      <span className="small text-body-secondary d-inline-flex align-items-center gap-1">
                        {s.sub} <ArrowUpRight size={13} />
                      </span>
                    </div>
                    <div
                      className="saas-icon-box"
                      style={{ backgroundColor: s.iconBg, color: s.iconColor }}
                    >
                      <s.icon size={22} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>
        ))}
      </div>

      {/* Primary Analytics Row */}
      <div className="row g-3 g-lg-4">
        <div className="col-12 col-lg-8">
          <Card className="h-100">
            <CardHeader className="d-flex flex-row align-items-center justify-content-between px-4 pt-4 pb-2">
              <div>
                <CardTitle className="d-flex align-items-center gap-2">
                  <TrendingUp size={18} className="text-primary" />
                  Onboarding Trend
                </CardTitle>
                <p className="small text-body-secondary mb-0">
                  New teachers &amp; students over the last 6 months
                </p>
              </div>
              <div className="d-flex align-items-center gap-3 small text-body-secondary">
                <span className="d-inline-flex align-items-center gap-1">
                  <span
                    className="rounded-1 d-inline-block"
                    style={{ width: 10, height: 10, backgroundColor: "#4f46e5" }}
                  />
                  Teachers
                </span>
                <span className="d-inline-flex align-items-center gap-1">
                  <span
                    className="rounded-1 d-inline-block"
                    style={{ width: 10, height: 10, backgroundColor: "#10b981" }}
                  />
                  Students
                </span>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-3">
              <div className="d-flex align-items-end gap-3" style={{ height: 190 }}>
                {data.growth.map((g) => {
                  const total = g.teachers + g.students;
                  const teacherH = Math.round((g.teachers / maxGrowth) * 100);
                  const studentH = Math.round((g.students / maxGrowth) * 100);
                  return (
                    <div
                      key={g.label}
                      className="flex-grow-1 d-flex flex-column align-items-center gap-2 h-100 justify-content-end"
                    >
                      <span className="small fw-semibold text-body-secondary">
                        {total || ""}
                      </span>
                      <div
                        className="d-flex align-items-end justify-content-center gap-1 w-100 h-100"
                        style={{ maxWidth: 52 }}
                      >
                        <div
                          className="w-50 rounded-top"
                          style={{
                            height: `${g.teachers ? Math.max(6, teacherH) : 0}%`,
                            backgroundColor: "#4f46e5",
                            transition: "height 0.3s ease",
                          }}
                          title={`${g.teachers} teachers`}
                        />
                        <div
                          className="w-50 rounded-top"
                          style={{
                            height: `${g.students ? Math.max(6, studentH) : 0}%`,
                            backgroundColor: "#10b981",
                            transition: "height 0.3s ease",
                          }}
                          title={`${g.students} students`}
                        />
                      </div>
                      <span className="small text-body-secondary">{g.label}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-lg-4">
          <Card className="h-100">
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="d-flex align-items-center gap-2">
                <FileText size={18} className="text-primary" />
                Papers by Status
              </CardTitle>
              <p className="small text-body-secondary mb-0">
                Distribution across workflow stages
              </p>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-3 d-flex flex-column gap-3">
              {data.paperStatus.every((s) => s.count === 0) ? (
                <p className="py-4 text-center small text-body-secondary mb-0">
                  No papers created yet.
                </p>
              ) : (
                data.paperStatus.map((s) => {
                  const pct = Math.round((s.count / totalPapers) * 100);
                  const barClass =
                    s.status === "PUBLISHED"
                      ? "bg-success"
                      : s.status === "DRAFT"
                        ? "bg-warning"
                        : "bg-secondary";
                  return (
                    <div key={s.status}>
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="fw-medium text-body-secondary">
                          {PAPER_STATUS_LABELS[s.status]}
                        </span>
                        <span className="fw-semibold text-body">
                          {s.count} ({pct}%)
                        </span>
                      </div>
                      <div className="progress" style={{ height: 8 }}>
                        <div
                          className={`progress-bar ${barClass}`}
                          role="progressbar"
                          style={{ width: `${pct}%` }}
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        />
                      </div>
                    </div>
                  );
                })
              )}

              <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center small text-body-secondary">
                <span>Total assignments</span>
                <span className="fw-semibold text-body">
                  {data.assignmentCount} ({data.activeAssignments} active)
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Secondary Metrics Row */}
      <div className="row g-3 g-lg-4">
        <div className="col-12 col-lg-4">
          <Card className="h-100">
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="d-flex align-items-center gap-2">
                <Sparkles size={18} className="text-warning" />
                AI Review Pipeline
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-2 d-flex flex-column gap-3">
              {aiTotal === 0 ? (
                <p className="py-4 text-center small text-body-secondary mb-0">
                  No AI-generated questions yet.
                </p>
              ) : (
                <>
                  <div className="d-flex align-items-baseline gap-2">
                    <span className="display-6 fw-bold text-warning">
                      {data.pendingAiQuestions}
                    </span>
                    <span className="small text-body-secondary">awaiting review</span>
                  </div>
                  <div className="d-flex flex-wrap gap-3 small text-body-secondary">
                    <span className="d-inline-flex align-items-center gap-1 text-success">
                      <ClipboardCheck size={15} />
                      {data.aiApprovedTotal} approved
                    </span>
                    <span className="d-inline-flex align-items-center gap-1 text-danger">
                      {data.aiRejectedTotal} rejected
                    </span>
                  </div>
                </>
              )}
              <div className="mt-auto">
                <Link href="/dashboard/teacher/questions/review">
                  <Button variant="outline" size="sm">
                    Open Review Queue <ArrowRight size={14} />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-lg-4">
          <Card className="h-100">
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="d-flex align-items-center gap-2">
                <Layers size={18} className="text-primary" />
                Top Subject Banks
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-2">
              {data.subjects.length === 0 ? (
                <p className="py-4 text-center small text-body-secondary mb-0">
                  No questions in the bank yet.
                </p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {data.subjects.map((s, i) => {
                    const widthPct = Math.max(
                      6,
                      Math.round((s.questionCount / (data.subjects[0]?.questionCount || 1)) * 100)
                    );
                    return (
                      <div key={s.id}>
                        <div className="d-flex justify-content-between align-items-center small mb-1">
                          <span className="fw-medium text-truncate">
                            <span className="text-body-secondary me-2">{i + 1}.</span>
                            {s.name}
                          </span>
                          <span className="badge rounded-pill bg-body-tertiary text-body fw-semibold">
                            {s.questionCount} Qs
                          </span>
                        </div>
                        <div className="progress" style={{ height: 6 }}>
                          <div
                            className="progress-bar"
                            style={{ width: `${widthPct}%`, backgroundColor: "#4f46e5" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-lg-4">
          <Card className="h-100">
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="d-flex align-items-center gap-2">
                <PenLine size={18} className="text-success" />
                Grading Health
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-2 d-flex flex-column gap-3">
              <div className="d-flex align-items-baseline gap-2">
                <span className="display-6 fw-bold text-body">
                  {data.averagePercent !== null ? `${data.averagePercent}%` : "—"}
                </span>
                <span className="small text-body-secondary">school average</span>
              </div>
              <p className="small text-body-secondary mb-0">
                {data.gradedSubmissions > 0
                  ? `Calculated from ${data.gradedSubmissions} graded submission${data.gradedSubmissions === 1 ? "" : "s"}.`
                  : "No graded submissions recorded yet."}
              </p>
              <div className="mt-auto d-flex flex-wrap gap-2">
                <Link href="/dashboard/teacher/assignments">
                  <Button variant="outline" size="sm">
                    <ClipboardList size={14} />
                    Assignments
                  </Button>
                </Link>
                <Link href="/dashboard/admin/users">
                  <Button variant="outline" size="sm">
                    <Users size={14} />
                    Staff
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Activity Row */}
      <div className="row g-3 g-lg-4">
        <div className="col-12 col-lg-6">
          <Card className="h-100">
            <CardHeader className="px-4 pt-4 pb-2 d-flex flex-row align-items-center justify-content-between">
              <CardTitle>Recent Assignments</CardTitle>
              <Link href="/dashboard/teacher/assignments" className="small fw-semibold text-primary">
                View all
              </Link>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-2">
              {data.assignments.length === 0 ? (
                <p className="py-5 text-center small text-body-secondary mb-0">
                  No assignments created yet.
                </p>
              ) : (
                <div className="d-flex flex-column divide-y">
                  {data.assignments.map((a) => {
                    const pct =
                      a.totalSubmissions > 0
                        ? Math.round((a.submittedCount / a.totalSubmissions) * 100)
                        : 0;
                    return (
                      <div
                        key={a.id}
                        className="saas-list-row d-flex align-items-center justify-content-between gap-3 border-bottom"
                      >
                        <div className="min-w-0">
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span className="fw-semibold small text-truncate text-body">
                              {a.title}
                            </span>
                            <Badge
                              variant="outline"
                              className={STATUS_BADGE_CLASS[a.status] ?? ""}
                            >
                              {a.status}
                            </Badge>
                          </div>
                          <p className="small text-body-secondary text-truncate mb-0">
                            {a.className} &middot; {a.paperTitle}
                          </p>
                        </div>
                        <div className="text-end flex-shrink-0">
                          <div className="fw-bold small text-body">{pct}%</div>
                          <div className="text-body-secondary" style={{ fontSize: 11 }}>
                            submitted
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-lg-6">
          <Card className="h-100">
            <CardHeader className="px-4 pt-4 pb-2 d-flex flex-row align-items-center justify-content-between">
              <CardTitle>Recent Papers</CardTitle>
              <Link href="/dashboard/papers" className="small fw-semibold text-primary">
                View all
              </Link>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-2">
              {data.recentPapers.length === 0 ? (
                <p className="py-5 text-center small text-body-secondary mb-0">
                  No papers yet — create the first one.
                </p>
              ) : (
                <div className="d-flex flex-column">
                  {data.recentPapers.map((p) => (
                    <Link
                      key={p.id}
                      href={`/dashboard/papers/${p.id}`}
                      className="saas-list-row d-flex align-items-center justify-content-between gap-3 border-bottom text-decoration-none"
                    >
                      <div className="min-w-0">
                        <div className="d-flex align-items-center gap-2 mb-1">
                          <span className="fw-semibold small text-truncate text-body">
                            {p.title}
                          </span>
                          <Badge
                            variant="outline"
                            className={STATUS_BADGE_CLASS[p.status] ?? ""}
                          >
                            {p.status}
                          </Badge>
                        </div>
                        <p className="small text-body-secondary text-truncate mb-0">
                          {p.subjectName} &middot; {p.creatorName ?? "—"} &middot;{" "}
                          {formatDateISO(p.createdAt)}
                        </p>
                      </div>
                      <ArrowRight size={16} className="text-body-secondary flex-shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Quick Management Shortcuts */}
      <Card>
        <CardHeader className="px-4 pt-4 pb-2">
          <CardTitle className="d-flex align-items-center gap-2">
            <FolderTree size={18} className="text-primary" />
            Quick Management
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-2">
          <div className="d-flex flex-wrap gap-2">
            {[
              { label: "Users & Staff", href: "/dashboard/admin/users", icon: Users },
              { label: "Classes & Sections", href: "/dashboard/admin/classes", icon: Building2 },
              { label: "Curriculum", href: "/dashboard/taxonomy", icon: FolderTree },
              { label: "All Papers", href: "/dashboard/papers", icon: FileText },
              { label: "Question Bank", href: "/dashboard/questions", icon: HelpCircle },
            ].map((a) => (
              <Link key={a.href} href={a.href}>
                <Button variant="outline" size="sm">
                  <a.icon size={15} />
                  {a.label}
                </Button>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
