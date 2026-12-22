"use client";

import { useState, useTransition, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FileSpreadsheet,
  Printer,
  Search,
  Filter,
  BarChart3,
  FileText,
  Users,
  GraduationCap,
  HelpCircle,
  Database,
  CheckCircle2,
  Clock,
  RefreshCw,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import {
  generateReportData,
  exportReportToExcel,
  getReportSchools,
  type ReportType,
} from "./reports-actions";

type SchoolOption = {
  id: string;
  name: string;
  slug: string;
  planTier: string;
};

export function ReportsTab() {
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<string>("ALL");
  const [reportType, setReportType] = useState<ReportType>("questions");
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "all">("all");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");

  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);
  const [isPending, startTransition] = useTransition();

  // Load schools dropdown once
  useEffect(() => {
    getReportSchools()
      .then((data) => setSchools(data))
      .catch(() => toast.error("Could not load schools list for filter."));
  }, []);

  // Fetch report data on filter changes
  async function loadData() {
    setLoading(true);
    try {
      const res = await generateReportData({
        schoolId: selectedSchool,
        reportType,
        dateRange,
        status: statusFilter,
        search,
      });
      setReportData(res);
    } catch {
      toast.error("Failed to generate report data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSchool, reportType, dateRange, statusFilter]);

  // Export to Excel (.xlsx)
  async function handleExcelExport() {
    setExporting(true);
    try {
      const { base64, fileName } = await exportReportToExcel({
        schoolId: selectedSchool,
        reportType,
        dateRange,
        status: statusFilter,
        search,
      });

      const byteCharacters = atob(base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Excel report exported successfully!");
    } catch {
      toast.error("Failed to export Excel report.");
    } finally {
      setExporting(false);
    }
  }

  // Print / Save to PDF
  function handlePrintPDF() {
    window.print();
  }

  const currentSchoolName =
    selectedSchool === "ALL"
      ? "All Schools (Cross-Tenant)"
      : schools.find((s) => s.id === selectedSchool)?.name ?? "Selected School";

  return (
    <div className="space-y-6">
      {/* ── Filters & Controls Bar ── */}
      <Card className="border-border/60 bg-card/60 backdrop-blur-sm print:hidden">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:flex lg:flex-wrap lg:items-center">
              {/* School Filter */}
              <div className="space-y-1.5 min-w-[200px]">
                <Label className="text-xs font-semibold text-muted-foreground">School Tenant</Label>
                <Select value={selectedSchool} onValueChange={(v) => v && setSelectedSchool(v)}>
                  <SelectTrigger className="h-9 w-full bg-background text-xs">
                    <SelectValue placeholder="Select school" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="ALL">All Schools (Cross-Tenant)</SelectItem>
                    {schools.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.planTier})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Report Category */}
              <div className="space-y-1.5 min-w-[180px]">
                <Label className="text-xs font-semibold text-muted-foreground">Report Category</Label>
                <Select value={reportType} onValueChange={(v) => v && setReportType(v as ReportType)}>
                  <SelectTrigger className="h-9 w-full bg-background text-xs font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="questions">Question Bank</SelectItem>
                    <SelectItem value="students">Students Performance</SelectItem>
                    <SelectItem value="teachers">Teachers Productivity</SelectItem>
                    <SelectItem value="papers">Papers & Exams</SelectItem>
                    <SelectItem value="plans_quota">Plan & Quota Usage</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Timeframe */}
              <div className="space-y-1.5 min-w-[140px]">
                <Label className="text-xs font-semibold text-muted-foreground">Timeframe</Label>
                <Select value={dateRange} onValueChange={(v) => v && setDateRange(v as any)}>
                  <SelectTrigger className="h-9 w-full bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time</SelectItem>
                    <SelectItem value="7d">Last 7 Days</SelectItem>
                    <SelectItem value="30d">Last 30 Days</SelectItem>
                    <SelectItem value="90d">Last 90 Days</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Search query */}
              <div className="space-y-1.5 min-w-[180px]">
                <Label className="small fw-semibold text-body-secondary">Search</Label>
                <div className="input-group input-group-sm">
                  <span className="input-group-text bg-body border-end-0 text-body-secondary">
                    <Search size={14} />
                  </span>
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && loadData()}
                    placeholder="Filter records..."
                    className="form-control-sm border-start-0 ps-1"
                  />
                </div>
              </div>
            </div>

            {/* Export Buttons */}
            <div className="flex items-center gap-2 self-end">
              <Button
                variant="outline"
                size="sm"
                onClick={loadData}
                disabled={loading}
                className="h-9 gap-1.5 text-xs font-semibold font-[Nunito]"
                title="Refresh Report"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleExcelExport}
                disabled={exporting || loading}
                className="h-9 gap-1.5 text-xs font-semibold font-[Nunito] border-emerald-600/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {exporting ? "Generating..." : "Export Excel (.xlsx)"}
              </Button>

              <Button
                size="sm"
                onClick={handlePrintPDF}
                disabled={loading}
                className="h-9 gap-1.5 text-xs font-semibold font-[Nunito] bg-primary text-primary-foreground shadow-xs hover:bg-primary/90"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Printable Header (visible on paper/PDF export) ── */}
      <div className="hidden print:block border-b pb-4 mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          SchoolPaperGen SaaS — Audit & Performance Report
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Scope: {currentSchoolName} | Report: {reportType.toUpperCase()} | Generated: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* ── KPI Summary Cards ── */}
      {reportData?.summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {reportType === "questions" && (
            <>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Total Questions</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold">{reportData.summary.total}</p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Approved & Active</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {reportData.summary.approved}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Pending Review</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {reportData.summary.pending}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Approval Rate</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-primary">
                    {reportData.summary.approvalRate}%
                  </p>
                </CardContent>
              </Card>
            </>
          )}

          {reportType === "students" && (
            <>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Total Students</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold">{reportData.summary.total}</p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Active Accounts</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {reportData.summary.active}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Exams Submitted</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-violet-600 dark:text-violet-400">
                    {reportData.summary.totalSubmissions}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Submission Rate</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-primary">
                    {reportData.summary.avgCompletion}%
                  </p>
                </CardContent>
              </Card>
            </>
          )}

          {reportType === "teachers" && (
            <>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Total Teachers</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold">{reportData.summary.total}</p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Active Staff</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {reportData.summary.active}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Papers Authored</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {reportData.summary.totalPapersCreated}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Reviews Completed</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-primary">
                    {reportData.summary.totalReviews}
                  </p>
                </CardContent>
              </Card>
            </>
          )}

          {reportType === "papers" && (
            <>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Total Papers</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold">{reportData.summary.total}</p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Published Papers</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {reportData.summary.published}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Blueprint Auto-Mode</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-violet-600 dark:text-violet-400">
                    {reportData.summary.blueprint}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Blueprint Share</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-primary">
                    {reportData.summary.blueprintRatio}%
                  </p>
                </CardContent>
              </Card>
            </>
          )}

          {reportType === "plans_quota" && (
            <>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Total Tenants</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold">{reportData.summary.totalTenants}</p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Active Tenants</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {reportData.summary.activeTenants}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">White-Labeled Schools</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {reportData.summary.whiteLabeled}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold">Pro / Enterprise Tiers</p>
                  <p className="mt-1 font-[Rasa] text-2xl font-bold text-primary">
                    {reportData.summary.proOrEnterprise}
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* ── Detailed Records Table ── */}
      <Card className="border-border/60">
        <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            Detailed Records ({reportData?.items?.length ?? 0} rows)
          </CardTitle>
          <span className="text-xs text-muted-foreground font-[Nunito]">
            Showing records for: <strong className="text-foreground">{currentSchoolName}</strong>
          </span>
        </CardHeader>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-16 text-center text-sm text-muted-foreground flex flex-col items-center justify-center gap-2">
              <RefreshCw className="h-6 w-6 animate-spin text-primary" />
              Generating report data...
            </div>
          ) : reportData?.items?.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              No matching records found for the selected criteria.
            </div>
          ) : (
            <Table>
              <TableHeader>
                {reportType === "questions" && (
                  <TableRow>
                    <TableHead className="w-24">Code</TableHead>
                    <TableHead className="min-w-[260px]">Question Snippet</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Difficulty</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>School</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                )}

                {reportType === "students" && (
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>School</TableHead>
                    <TableHead className="text-center">Assigned</TableHead>
                    <TableHead className="text-center">Submitted</TableHead>
                    <TableHead className="text-center">Avg Score</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                )}

                {reportType === "teachers" && (
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Assigned Subjects</TableHead>
                    <TableHead>School</TableHead>
                    <TableHead className="text-center">Papers</TableHead>
                    <TableHead className="text-center">Reviews</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                )}

                {reportType === "papers" && (
                  <TableRow>
                    <TableHead>Paper Title</TableHead>
                    <TableHead>School</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead className="text-center">Marks</TableHead>
                    <TableHead className="text-center">Questions</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                )}

                {reportType === "plans_quota" && (
                  <TableRow>
                    <TableHead>School Name</TableHead>
                    <TableHead>Subdomain</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Teachers (Used/Limit)</TableHead>
                    <TableHead>Students (Used/Limit)</TableHead>
                    <TableHead>Papers Created</TableHead>
                    <TableHead>White-Label</TableHead>
                    <TableHead>Custom Domain</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                )}
              </TableHeader>

              <TableBody>
                {reportType === "questions" &&
                  reportData.items.map((q: any) => (
                    <TableRow key={q.id}>
                      <TableCell className="font-mono text-xs font-semibold">{q.code}</TableCell>
                      <TableCell className="text-xs text-foreground font-medium max-w-sm truncate">
                        {q.questionText}
                      </TableCell>
                      <TableCell className="text-xs">{q.questionType}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            q.difficulty === "EASY"
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              : q.difficulty === "MEDIUM"
                              ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                              : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30"
                          }
                        >
                          {q.difficulty}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-semibold">{q.marks}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{q.subjectName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{q.authorName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{q.schoolName}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            q.status === "APPROVED"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              : q.status === "PENDING"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                              : "bg-zinc-500/15 text-zinc-700 dark:text-zinc-400 border-zinc-500/30"
                          }
                        >
                          {q.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}

                {reportType === "students" &&
                  reportData.items.map((s: any) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-semibold text-xs text-foreground">{s.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.email}</TableCell>
                      <TableCell className="text-xs">{s.className}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.schoolName}</TableCell>
                      <TableCell className="text-center text-xs font-semibold">{s.examsAssigned}</TableCell>
                      <TableCell className="text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {s.examsSubmitted}
                      </TableCell>
                      <TableCell className="text-center text-xs font-bold">{s.averageScore}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            s.isActive
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-zinc-500/15 text-zinc-700 dark:text-zinc-400 border-zinc-500/30"
                          }
                        >
                          {s.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}

                {reportType === "teachers" &&
                  reportData.items.map((t: any) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-semibold text-xs text-foreground">{t.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{t.email}</TableCell>
                      <TableCell className="text-xs max-w-xs truncate">{t.subjects}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{t.schoolName}</TableCell>
                      <TableCell className="text-center text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {t.papersCreated}
                      </TableCell>
                      <TableCell className="text-center text-xs font-semibold text-primary">
                        {t.questionsReviewed}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            t.isActive
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-zinc-500/15 text-zinc-700 dark:text-zinc-400 border-zinc-500/30"
                          }
                        >
                          {t.isActive ? "Active" : "Suspended"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}

                {reportType === "papers" &&
                  reportData.items.map((p: any) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-semibold text-xs text-foreground">{p.title}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.schoolName}</TableCell>
                      <TableCell className="text-xs">{p.subjectName}</TableCell>
                      <TableCell className="text-center text-xs font-bold">{p.totalMarks}</TableCell>
                      <TableCell className="text-center text-xs font-semibold">{p.totalQuestions}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            p.generationMode === "BLUEPRINT"
                              ? "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-500/30"
                              : "bg-primary/10 text-primary border-primary/20"
                          }
                        >
                          {p.generationMode}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            p.status === "PUBLISHED"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                          }
                        >
                          {p.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}

                {reportType === "plans_quota" &&
                  reportData.items.map((s: any) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-semibold text-xs text-foreground">{s.name}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{s.slug}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-semibold">
                          {s.planName}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {s.teachers} / <span className="text-muted-foreground">{s.teacherLimit}</span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {s.students} / <span className="text-muted-foreground">{s.studentLimit}</span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {s.papers} / <span className="text-muted-foreground">{s.paperLimit}</span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            s.whiteLabelEnabled
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-zinc-500/15 text-zinc-700 dark:text-zinc-400 border-zinc-500/30"
                          }
                        >
                          {s.whiteLabelEnabled ? "Enabled" : "Standard"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{s.customDomain}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            s.isActive
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30"
                          }
                        >
                          {s.isActive ? "Active" : "Suspended"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  );
}
