"use server";

import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { parseSchoolPlanConfig, parseWhiteLabelConfig, getEffectiveSchoolPlan, type PlanLimits } from "@/lib/plans";
import ExcelJS from "exceljs";

export type ReportType = "questions" | "students" | "teachers" | "papers" | "plans_quota";

export type ReportFilterParams = {
  schoolId?: string; // "ALL" or specific schoolId
  reportType: ReportType;
  dateRange?: "7d" | "30d" | "90d" | "all";
  status?: string;
  search?: string;
};

function dateFilter(range?: "7d" | "30d" | "90d" | "all"): Date | undefined {
  if (!range || range === "all") return undefined;
  const now = new Date();
  if (range === "7d") now.setDate(now.getDate() - 7);
  else if (range === "30d") now.setDate(now.getDate() - 30);
  else if (range === "90d") now.setDate(now.getDate() - 90);
  return now;
}

// ─────────────────────────────────────────────────────────
//  Get Schools List for Report Filter Dropdown
// ─────────────────────────────────────────────────────────
export async function getReportSchools() {
  await requireSuperAdmin();
  const schools = await prisma.school.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true, planTier: true },
  });
  return schools;
}

// ─────────────────────────────────────────────────────────
//  Fetch Consolidated Report Data with KPI Summaries
// ─────────────────────────────────────────────────────────
export async function generateReportData(params: ReportFilterParams) {
  await requireSuperAdmin();

  const { schoolId, reportType, dateRange, status, search } = params;
  const isAllSchools = !schoolId || schoolId === "ALL";
  const sinceDate = dateFilter(dateRange);

  const schoolFilter = isAllSchools ? {} : { schoolId };
  const dateQuery = sinceDate ? { createdAt: { gte: sinceDate } } : {};

  if (reportType === "questions") {
    const where: any = {
      ...schoolFilter,
      ...dateQuery,
    };
    if (status && status !== "ALL") where.status = status;
    if (search?.trim()) {
      where.OR = [
        { questionText: { contains: search.trim(), mode: "insensitive" } },
        { code: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    const [rows, totalCount, approvedCount, pendingCount, rejectedCount] = await Promise.all([
      prisma.question.findMany({
        where,
        take: 200,
        orderBy: { createdAt: "desc" },
        include: {
          school: { select: { name: true } },
          subject: { select: { name: true } },
          chapter: { select: { name: true } },
          reviewedBy: { select: { name: true, email: true } },
          assignedTeacher: { select: { name: true, email: true } },
        },
      }),
      prisma.question.count({ where }),
      prisma.question.count({ where: { ...where, status: "APPROVED" } }),
      prisma.question.count({ where: { ...where, status: "PENDING" } }),
      prisma.question.count({ where: { ...where, status: "REJECTED" } }),
    ]);

    const items = rows.map((q) => ({
      id: q.id,
      code: q.code || "—",
      questionText: q.questionText.replace(/<[^>]*>?/gm, "").slice(0, 120),
      questionType: q.questionType,
      difficulty: q.difficulty,
      marks: q.marks,
      bloomLevel: q.bloomLevel || "—",
      status: q.status,
      subjectName: q.subject?.name || "—",
      chapterName: q.chapter?.name || "—",
      authorName: q.createdByAi
        ? "AI Generator"
        : q.reviewedBy?.name || q.assignedTeacher?.name || "Faculty",
      schoolName: q.school.name,
      createdAt: q.createdAt.toISOString(),
    }));

    return {
      reportType,
      totalCount,
      summary: {
        total: totalCount,
        approved: approvedCount,
        pending: pendingCount,
        rejected: rejectedCount,
        approvalRate: totalCount ? Math.round((approvedCount / totalCount) * 100) : 0,
      },
      items,
    };
  }

  if (reportType === "students") {
    const where: any = {
      ...schoolFilter,
      role: "STUDENT",
      ...dateQuery,
    };
    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: "insensitive" } },
        { email: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    const students = await prisma.user.findMany({
      where,
      take: 200,
      orderBy: { createdAt: "desc" },
      include: {
        school: { select: { name: true } },
        classLevel: { select: { name: true } },
        submissions: {
          select: {
            totalScore: true,
            status: true,
            submittedAt: true,
            assignment: {
              select: {
                paper: { select: { totalMarks: true } },
              },
            },
          },
        },
      },
    });

    const items = students.map((s) => {
      const submissions = s.submissions || [];
      const submittedExams = submissions.filter(
        (sub: any) => sub.status === "SUBMITTED" || sub.status === "AUTO_SUBMITTED"
      );
      const gradedExams = submissions.filter((sub: any) => sub.totalScore !== null && sub.totalScore !== undefined);
      const totalScore = gradedExams.reduce((acc: number, curr: any) => acc + (curr.totalScore || 0), 0);
      const totalMaxScore = gradedExams.reduce(
        (acc: number, curr: any) => acc + (curr.assignment?.paper?.totalMarks || 100),
        0
      );
      const avgScore = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

      return {
        id: s.id,
        name: s.name || "Student",
        email: s.email,
        schoolName: s.school.name,
        className: s.classLevel?.name || "Unassigned",
        isActive: s.isActive,
        examsAssigned: submissions.length,
        examsSubmitted: submittedExams.length,
        averageScore: gradedExams.length > 0 ? `${avgScore}%` : "—",
        createdAt: s.createdAt.toISOString(),
      };
    });

    const totalStudents = await prisma.user.count({ where });
    const totalSubmissions = items.reduce((acc, i) => acc + i.examsSubmitted, 0);

    return {
      reportType,
      totalCount: totalStudents,
      summary: {
        total: totalStudents,
        active: items.filter((i) => i.isActive).length,
        totalSubmissions,
        avgCompletion: items.length > 0
          ? Math.round((totalSubmissions / Math.max(1, items.reduce((acc, i) => acc + i.examsAssigned, 0))) * 100)
          : 0,
      },
      items,
    };
  }

  if (reportType === "teachers") {
    const where: any = {
      ...schoolFilter,
      role: "TEACHER",
      ...dateQuery,
    };
    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: "insensitive" } },
        { email: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    const teachers = await prisma.user.findMany({
      where,
      take: 200,
      orderBy: { createdAt: "desc" },
      include: {
        school: { select: { name: true } },
        papers: { select: { id: true } },
        assignedSubjects: { include: { subject: { select: { name: true } } } },
        reviewedQuestions: { select: { id: true } },
      },
    });

    const items = teachers.map((t) => ({
      id: t.id,
      name: t.name || "Teacher",
      email: t.email,
      schoolName: t.school.name,
      subjects: t.assignedSubjects.map((s) => s.subject.name).join(", ") || "General",
      papersCreated: t.papers.length,
      questionsReviewed: t.reviewedQuestions.length,
      isActive: t.isActive,
      joinedAt: t.createdAt.toISOString(),
    }));

    const totalTeachers = await prisma.user.count({ where });
    const totalPapersCreated = items.reduce((acc, t) => acc + t.papersCreated, 0);
    const totalReviews = items.reduce((acc, t) => acc + t.questionsReviewed, 0);

    return {
      reportType,
      totalCount: totalTeachers,
      summary: {
        total: totalTeachers,
        active: items.filter((t) => t.isActive).length,
        totalPapersCreated,
        totalReviews,
      },
      items,
    };
  }

  if (reportType === "papers") {
    const where: any = {
      ...schoolFilter,
      ...dateQuery,
    };
    if (status && status !== "ALL") where.status = status;
    if (search?.trim()) {
      where.title = { contains: search.trim(), mode: "insensitive" };
    }

    const papers = await prisma.paper.findMany({
      where,
      take: 200,
      orderBy: { createdAt: "desc" },
      include: {
        school: { select: { name: true } },
        subject: { select: { name: true } },
        createdBy: { select: { name: true, email: true } },
        sections: {
          select: {
            _count: { select: { questions: true } },
          },
        },
      },
    });

    const items = papers.map((p) => {
      const totalQuestions = p.sections.reduce((sum, s) => sum + s._count.questions, 0);
      return {
        id: p.id,
        title: p.title,
        schoolName: p.school.name,
        subjectName: p.subject?.name || "General",
        totalMarks: p.totalMarks,
        totalQuestions,
        generationMode: p.generationMode,
        status: p.status,
        authorName: p.createdBy?.name || p.createdBy?.email || "—",
        createdAt: p.createdAt.toISOString(),
      };
    });

    const totalPapers = await prisma.paper.count({ where });
    const publishedCount = await prisma.paper.count({ where: { ...where, status: "PUBLISHED" } });
    const blueprintCount = await prisma.paper.count({ where: { ...where, generationMode: "BLUEPRINT" } });

    return {
      reportType,
      totalCount: totalPapers,
      summary: {
        total: totalPapers,
        published: publishedCount,
        blueprint: blueprintCount,
        manual: totalPapers - blueprintCount,
        blueprintRatio: totalPapers ? Math.round((blueprintCount / totalPapers) * 100) : 0,
      },
      items,
    };
  }

  // default: plans_quota
  const schools = await prisma.school.findMany({
    where: isAllSchools ? {} : { id: schoolId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          papers: true,
          questionBank: true,
          users: true,
        },
      },
    },
  });

  const [teacherCounts, studentCounts] = await Promise.all([
    prisma.user.groupBy({
      by: ["schoolId"],
      where: { role: "TEACHER" },
      _count: { _all: true },
    }),
    prisma.user.groupBy({
      by: ["schoolId"],
      where: { role: "STUDENT" },
      _count: { _all: true },
    }),
  ]);

  const teacherMap = new Map(teacherCounts.map((t) => [t.schoolId, t._count._all]));
  const studentMap = new Map(studentCounts.map((s) => [s.schoolId, s._count._all]));

  const items = schools.map((s) => {
    const plan = getEffectiveSchoolPlan(s);
    const whiteLabel = parseWhiteLabelConfig(s.whiteLabelConfig);
    const teachers = teacherMap.get(s.id) || 0;
    const students = studentMap.get(s.id) || 0;

    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      planTier: s.planTier,
      planName: plan.planName,
      isExpired: plan.isExpired,
      expiryDate: plan.expiryDate || "Never",
      teachers,
      teacherLimit: plan.limits.maxTeachers === -1 ? "Unlimited" : String(plan.limits.maxTeachers),
      students,
      studentLimit: plan.limits.maxStudents === -1 ? "Unlimited" : String(plan.limits.maxStudents),
      papers: s._count.papers,
      paperLimit: plan.limits.maxPapersPerMonth === -1 ? "Unlimited" : String(plan.limits.maxPapersPerMonth),
      questions: s._count.questionBank,
      questionLimit: plan.limits.maxQuestions === -1 ? "Unlimited" : String(plan.limits.maxQuestions),
      whiteLabelEnabled: whiteLabel.enabled,
      customDomain: whiteLabel.customDomain || "—",
      isActive: s.isActive,
    };
  });

  return {
    reportType: "plans_quota",
    totalCount: schools.length,
    summary: {
      totalTenants: schools.length,
      activeTenants: items.filter((s) => s.isActive).length,
      whiteLabeled: items.filter((s) => s.whiteLabelEnabled).length,
      proOrEnterprise: items.filter((s) => s.planTier === "PRO" || s.planTier === "ENTERPRISE").length,
    },
    items,
  };
}

// ─────────────────────────────────────────────────────────
//  Export Report to Formatted Excel (.xlsx) Base64 String
// ─────────────────────────────────────────────────────────
export async function exportReportToExcel(params: ReportFilterParams): Promise<{ base64: string; fileName: string }> {
  await requireSuperAdmin();

  const data = await generateReportData(params);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SchoolPaperGen SaaS Platform";
  workbook.created = new Date();

  const titleSheet = `${params.reportType.toUpperCase()}_REPORT`;
  const sheet = workbook.addWorksheet(titleSheet.slice(0, 31));

  // Platform Header Banner
  sheet.addRow(["SCHOOLPAPERGEN SAAS PLATFORM — AUDIT REPORT"]);
  sheet.addRow([`Report: ${params.reportType.toUpperCase()} | Generated: ${new Date().toLocaleString("en-IN")}`]);
  sheet.addRow([`School Scope: ${params.schoolId === "ALL" || !params.schoolId ? "All Tenants" : params.schoolId} | Timeframe: ${params.dateRange || "All Time"}`]);
  sheet.addRow([]);

  sheet.getRow(1).font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF02015C" } };
  sheet.getRow(2).font = { name: "Arial", size: 10, italic: true };
  sheet.getRow(3).font = { name: "Arial", size: 10, italic: true };

  // Generate Table Columns based on report type
  if (params.reportType === "questions") {
    sheet.columns = [
      { header: "Code", key: "code", width: 14 },
      { header: "Question Text", key: "questionText", width: 45 },
      { header: "Type", key: "questionType", width: 18 },
      { header: "Difficulty", key: "difficulty", width: 14 },
      { header: "Marks", key: "marks", width: 10 },
      { header: "Bloom Level", key: "bloomLevel", width: 16 },
      { header: "Subject", key: "subjectName", width: 20 },
      { header: "Chapter", key: "chapterName", width: 22 },
      { header: "Author", key: "authorName", width: 22 },
      { header: "School", key: "schoolName", width: 24 },
      { header: "Status", key: "status", width: 14 },
      { header: "Date Added", key: "createdAt", width: 18 },
    ];
  } else if (params.reportType === "students") {
    sheet.columns = [
      { header: "Student Name", key: "name", width: 25 },
      { header: "Email Address", key: "email", width: 30 },
      { header: "School", key: "schoolName", width: 25 },
      { header: "Class", key: "className", width: 18 },
      { header: "Exams Assigned", key: "examsAssigned", width: 16 },
      { header: "Exams Submitted", key: "examsSubmitted", width: 16 },
      { header: "Average Score", key: "averageScore", width: 15 },
      { header: "Active", key: "isActive", width: 12 },
      { header: "Enrolled Date", key: "createdAt", width: 18 },
    ];
  } else if (params.reportType === "teachers") {
    sheet.columns = [
      { header: "Teacher Name", key: "name", width: 25 },
      { header: "Email Address", key: "email", width: 30 },
      { header: "School", key: "schoolName", width: 25 },
      { header: "Assigned Subjects", key: "subjects", width: 30 },
      { header: "Papers Created", key: "papersCreated", width: 16 },
      { header: "Questions Reviewed", key: "questionsReviewed", width: 18 },
      { header: "Active Status", key: "isActive", width: 14 },
      { header: "Joined Date", key: "joinedAt", width: 18 },
    ];
  } else if (params.reportType === "papers") {
    sheet.columns = [
      { header: "Paper Title", key: "title", width: 35 },
      { header: "School", key: "schoolName", width: 25 },
      { header: "Subject", key: "subjectName", width: 20 },
      { header: "Marks", key: "totalMarks", width: 12 },
      { header: "Questions", key: "totalQuestions", width: 14 },
      { header: "Mode", key: "generationMode", width: 15 },
      { header: "Status", key: "status", width: 14 },
      { header: "Author", key: "authorName", width: 22 },
      { header: "Created Date", key: "createdAt", width: 18 },
    ];
  } else {
    sheet.columns = [
      { header: "School Name", key: "name", width: 28 },
      { header: "Subdomain Slug", key: "slug", width: 20 },
      { header: "Plan Tier", key: "planName", width: 20 },
      { header: "Teachers (Used / Limit)", key: "teacherLimit", width: 22 },
      { header: "Students (Used / Limit)", key: "studentLimit", width: 22 },
      { header: "Papers Created", key: "papers", width: 16 },
      { header: "Paper Limit", key: "paperLimit", width: 16 },
      { header: "Questions in Bank", key: "questions", width: 18 },
      { header: "White-Labeling", key: "whiteLabelEnabled", width: 16 },
      { header: "Custom Domain", key: "customDomain", width: 22 },
      { header: "Status", key: "isActive", width: 12 },
    ];
  }

  // Header row styling
  const headerRow = sheet.getRow(5);
  headerRow.values = sheet.columns.map((col) => col.header as string);
  headerRow.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  headerRow.height = 24;

  // Add Data Rows
  data.items.forEach((item: any, idx: number) => {
    const row = sheet.addRow(item);
    row.font = { name: "Arial", size: 10 };
    if (idx % 2 === 1) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  const fileName = `SchoolPaperGen_${params.reportType}_${new Date().toISOString().slice(0, 10)}.xlsx`;

  return { base64, fileName };
}
