"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Trophy,
  Target,
  Zap,
  BookOpen,
  Clock,
  Star,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  Calendar,
  ArrowRight,
  Play,
  Flame,
  Sparkles,
  Layers,
  Award,
  Filter,
  BarChart3,
  GraduationCap,
  Lock,
  FileText,
  Percent,
} from "lucide-react";
import type { StudentDashboardData } from "./dashboard-data";
import { startExam } from "./actions";

type Props = {
  data: StudentDashboardData;
  mustChangePassword?: boolean;
};

const GRADE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  "A+": {
    bg: "bg-emerald-500/15 dark:bg-emerald-500/20",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/30",
  },
  A: {
    bg: "bg-teal-500/15 dark:bg-teal-500/20",
    text: "text-teal-700 dark:text-teal-300",
    border: "border-teal-500/30",
  },
  B: {
    bg: "bg-blue-500/15 dark:bg-blue-500/20",
    text: "text-blue-700 dark:text-blue-300",
    border: "border-blue-500/30",
  },
  C: {
    bg: "bg-amber-500/15 dark:bg-amber-500/20",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-500/30",
  },
  D: {
    bg: "bg-orange-500/15 dark:bg-orange-500/20",
    text: "text-orange-700 dark:text-orange-300",
    border: "border-orange-500/30",
  },
  F: {
    bg: "bg-rose-500/15 dark:bg-rose-500/20",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-500/30",
  },
  "—": {
    bg: "bg-muted/50",
    text: "text-muted-foreground",
    border: "border-border",
  },
};

const STATUS_BADGE: Record<string, string> = {
  NOT_STARTED: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  IN_PROGRESS: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  SUBMITTED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  AUTO_SUBMITTED: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30",
};

export function StudentDashboardClient({ data, mustChangePassword }: Props) {
  const router = useRouter();
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);
  const [startingExamId, setStartingExamId] = useState<string | null>(null);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // Filtered upcoming exams
  const filteredUpcomingExams = useMemo(() => {
    if (selectedSubject === "ALL") return data.upcomingExams;
    return data.upcomingExams.filter(
      (e) => e.subjectName.toLowerCase() === selectedSubject.toLowerCase()
    );
  }, [data.upcomingExams, selectedSubject]);

  // Filtered recent results
  const filteredResults = useMemo(() => {
    if (selectedSubject === "ALL") return data.recentResults;
    return data.recentResults.filter(
      (r) => r.subjectName.toLowerCase() === selectedSubject.toLowerCase()
    );
  }, [data.recentResults, selectedSubject]);

  const liveExamsCount = data.upcomingExams.filter((e) => e.isLive).length;

  async function handleQuickStart(assignmentId: string) {
    setStartingExamId(assignmentId);
    try {
      const submissionId = await startExam(assignmentId);
      router.push(`/dashboard/student/exams/${submissionId}`);
    } catch {
      setStartingExamId(null);
    }
  }

  return (
    <div className="space-y-8 pb-12 font-[Nunito]">
      {/* ── 1. Hero Greeting Banner ────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-secondary/10 p-6 md:p-8 dark:from-primary/25 dark:via-primary/10 dark:to-secondary/15">
        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary dark:bg-primary/30 dark:text-primary-foreground">
                <GraduationCap className="h-3.5 w-3.5" />
                {data.student.className ? data.student.className : "Student Portal"}
              </span>
              <span className="text-xs text-muted-foreground">•</span>
              <span className="text-xs font-medium text-muted-foreground">
                {data.student.schoolName}
              </span>
              {liveExamsCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 animate-pulse border border-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {liveExamsCount} Live Test{liveExamsCount === 1 ? "" : "s"} Available
                </span>
              )}
            </div>

            <h1 className="font-[Rasa] text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              {greeting}, {data.student.name}! 👋
            </h1>

            <p className="max-w-2xl text-sm text-muted-foreground">
              {data.metrics.completedCount > 0
                ? `You've completed ${data.metrics.completedCount} exams with an overall score average of ${data.metrics.averageScorePercent}%. Keep up the momentum!`
                : "Welcome to your student learning hub! Here you can take exams, review marked answers, and track your performance."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/student/exams">
              <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-sm transition-all hover:scale-[1.02]">
                <Play className="h-4 w-4 fill-current" />
                View Exams
              </Button>
            </Link>
            <Link href="/dashboard/student/results">
              <Button variant="outline" className="gap-2 border-border/80 bg-background/80 hover:bg-accent font-semibold backdrop-blur-sm">
                <Award className="h-4 w-4 text-secondary" />
                My Results
              </Button>
            </Link>
          </div>
        </div>

        {/* Ambient background decoration */}
        <div className="pointer-events-none absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-secondary/10 blur-3xl dark:bg-secondary/15" />
        <div className="pointer-events-none absolute -left-12 -top-12 h-64 w-64 rounded-full bg-primary/10 blur-3xl dark:bg-primary/20" />
      </div>

      {/* ── Temporary Password Security Notice ── */}
      {mustChangePassword && (
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-amber-900 dark:text-amber-200">
                  Temporary Password Active
                </h3>
                <p className="mt-0.5 text-xs sm:text-sm text-amber-800/80 dark:text-amber-300/80">
                  Your account is currently using an initial temporary password. Please set a new personal password in Account Settings to ensure account security.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/settings?force=1"
              className="inline-flex items-center justify-center rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:text-neutral-950 dark:hover:bg-amber-400 shrink-0"
            >
              Update Password
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* ── 2. Top Metric Cards (Colorful gradients in dark & light) ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Completed Exams */}
        <Card className="relative overflow-hidden border-border/60 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-card p-5 shadow-sm transition-all hover:border-emerald-500/40 hover:shadow-md dark:from-emerald-950/30 dark:via-teal-950/10">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Exams Completed
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-[Rasa] text-3xl font-bold tracking-tight text-foreground">
                  {data.metrics.completedCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  / {data.metrics.totalAssigned} assigned
                </span>
              </div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/25 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Completion Rate</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {data.metrics.totalAssigned > 0
                  ? Math.round((data.metrics.completedCount / data.metrics.totalAssigned) * 100)
                  : 0}
                %
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60 dark:bg-muted/30">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{
                  width: `${
                    data.metrics.totalAssigned > 0
                      ? Math.round((data.metrics.completedCount / data.metrics.totalAssigned) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </Card>

        {/* Card 2: Average Score & Overall Grade */}
        <Card className="relative overflow-hidden border-border/60 bg-gradient-to-br from-violet-500/10 via-purple-500/5 to-card p-5 shadow-sm transition-all hover:border-violet-500/40 hover:shadow-md dark:from-violet-950/30 dark:via-purple-950/10">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Average Score
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-[Rasa] text-3xl font-bold tracking-tight text-foreground">
                  {data.metrics.averageScorePercent}%
                </span>
                <Badge
                  variant="outline"
                  className={`text-xs font-bold ${
                    GRADE_COLORS[data.metrics.overallGrade]?.bg || "bg-muted"
                  } ${GRADE_COLORS[data.metrics.overallGrade]?.text || ""} ${
                    GRADE_COLORS[data.metrics.overallGrade]?.border || ""
                  }`}
                >
                  Grade {data.metrics.overallGrade}
                </Badge>
              </div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:bg-violet-500/25 dark:text-violet-400">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
            <span>Pass Rate:</span>
            <span className="font-semibold text-foreground">
              {data.metrics.passedCount} of {data.metrics.completedCount} passed ({data.metrics.passRatePercent}%)
            </span>
          </div>
        </Card>

        {/* Card 3: Top Score */}
        <Card className="relative overflow-hidden border-border/60 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-card p-5 shadow-sm transition-all hover:border-amber-500/40 hover:shadow-md dark:from-amber-950/30 dark:via-orange-950/10">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Top Score
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-[Rasa] text-3xl font-bold tracking-tight text-foreground">
                  {data.metrics.bestScorePercent}%
                </span>
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  Best Record
                </span>
              </div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-500/25 dark:text-amber-400">
              <Trophy className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Marks Earned:</span>
            <span className="font-semibold text-foreground">
              {data.metrics.totalMarksEarned} / {data.metrics.totalMarksPossible}
            </span>
          </div>
        </Card>

        {/* Card 4: MCQ Accuracy */}
        <Card className="relative overflow-hidden border-border/60 bg-gradient-to-br from-sky-500/10 via-blue-500/5 to-card p-5 shadow-sm transition-all hover:border-sky-500/40 hover:shadow-md dark:from-sky-950/30 dark:via-blue-950/10">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                MCQ Accuracy
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-[Rasa] text-3xl font-bold tracking-tight text-foreground">
                  {data.metrics.mcqAccuracyPercent}%
                </span>
                <span className="text-xs text-muted-foreground">
                  {data.questionTypeStats.mcq.correct} / {data.questionTypeStats.mcq.attempted} Qs
                </span>
              </div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:bg-sky-500/25 dark:text-sky-400">
              <Target className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
            <span>Accuracy Rating:</span>
            <span className="font-semibold text-sky-600 dark:text-sky-400">
              {data.metrics.mcqAccuracyPercent >= 80
                ? "Excellent Precision"
                : data.metrics.mcqAccuracyPercent >= 60
                ? "Good Progress"
                : "Practice Needed"}
            </span>
          </div>
        </Card>
      </div>

      {/* ── 3. Interactive Subject Filter Pills ───────────────────── */}
      {data.subjectStats.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mr-1">
            <Filter className="h-3.5 w-3.5" />
            Filter by Subject:
          </span>
          <button
            onClick={() => setSelectedSubject("ALL")}
            className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
              selectedSubject === "ALL"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            All Subjects
          </button>

          {data.subjectStats.map((s) => {
            const isSelected = selectedSubject.toLowerCase() === s.subjectName.toLowerCase();
            return (
              <button
                key={s.subjectId}
                onClick={() => setSelectedSubject(isSelected ? "ALL" : s.subjectName)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all border ${
                  isSelected
                    ? `${s.colorScheme.bg} ${s.colorScheme.text} ${s.colorScheme.border} ring-2 ring-primary/30`
                    : "border-border/60 bg-card text-muted-foreground hover:text-foreground hover:border-border"
                }`}
              >
                {s.subjectName} ({s.examsCount})
              </button>
            );
          })}
        </div>
      )}

      {/* ── 4. Subject-Wise Mastery Cards Grid ──────────────────── */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-[Rasa] text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              Subject Performance & Mastery
            </h2>
            <p className="text-xs text-muted-foreground">
              Your average score and mastery status across curriculum subjects.
            </p>
          </div>
        </div>

        {data.subjectStats.length === 0 ? (
          <Card className="border-border/50 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted/60">
              <BookOpen className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">No subjects recorded yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              As your teachers assign tests in your subjects, your mastery metrics will appear here.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.subjectStats.map((s) => {
              const isSelected = selectedSubject.toLowerCase() === s.subjectName.toLowerCase();
              return (
                <Card
                  key={s.subjectId}
                  onClick={() => setSelectedSubject(isSelected ? "ALL" : s.subjectName)}
                  className={`cursor-pointer border-border/60 bg-gradient-to-br ${s.colorScheme.gradient} p-5 shadow-sm transition-all hover:scale-[1.01] hover:shadow-md ${
                    isSelected ? "ring-2 ring-primary border-primary/50" : ""
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.colorScheme.bg} ${s.colorScheme.text}`}>
                        <span className="font-bold text-xs">{s.subjectCode.slice(0, 3)}</span>
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-foreground">{s.subjectName}</h3>
                        <p className="text-xs text-muted-foreground">
                          {s.examsCount} Test{s.examsCount === 1 ? "" : "s"} Completed
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant="outline"
                      className={`text-[10px] font-bold ${
                        s.status === "Mastered"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                          : s.status === "Proficient"
                          ? "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30"
                          : s.status === "Developing"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          : "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
                      }`}
                    >
                      {s.status}
                    </Badge>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-muted-foreground">Average Score</span>
                      <span className="font-bold text-foreground text-sm">
                        {s.averagePercent}%
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60 dark:bg-muted/30">
                      <div
                        className={`h-full rounded-full ${s.colorScheme.bar} transition-all duration-500`}
                        style={{ width: `${s.averagePercent}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[11px] text-muted-foreground pt-1">
                      <span>Highest Score:</span>
                      <span className="font-semibold text-foreground">{s.bestPercent}%</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* ── 5. Score Progression Trendline & Trajectory ───────────── */}
      {data.performanceTimeline.length > 1 && (
        <Card className="border-border/60 bg-card p-6 shadow-sm">
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="font-[Rasa] text-xl font-bold flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-secondary" />
                Performance Trajectory & Progress
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Chronological score trajectory over your recent completed tests.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Score Trend
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="h-0.5 w-3 bg-emerald-500/60" />
                Pass Target (40%)
              </span>
            </div>
          </div>

          <div className="relative pt-4">
            {/* SVG Interactive Line Chart */}
            <div className="h-44 w-full">
              <svg className="h-full w-full overflow-visible" viewBox="0 0 600 160" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Grid horizontal guidelines */}
                {[0, 25, 50, 75, 100].map((level) => {
                  const y = 140 - (level / 100) * 120;
                  return (
                    <g key={level}>
                      <line
                        x1="30"
                        y1={y}
                        x2="590"
                        y2={y}
                        stroke="currentColor"
                        className="text-border/40"
                        strokeDasharray={level === 40 ? "4 4" : "2 2"}
                        strokeWidth="1"
                      />
                      <text
                        x="5"
                        y={y + 3}
                        className="fill-muted-foreground text-[9px]"
                        fontFamily="sans-serif"
                      >
                        {level}%
                      </text>
                    </g>
                  );
                })}

                {/* 40% Target guideline highlight */}
                <line
                  x1="30"
                  y1={140 - 0.4 * 120}
                  x2="590"
                  y2={140 - 0.4 * 120}
                  stroke="#10b981"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                  opacity="0.6"
                />

                {/* Area under curve */}
                {(() => {
                  const pts = data.performanceTimeline.map((p, i) => {
                    const x =
                      35 +
                      (i / Math.max(data.performanceTimeline.length - 1, 1)) * 545;
                    const y = 140 - (p.percentage / 100) * 120;
                    return { x, y };
                  });

                  if (pts.length < 2) return null;
                  const first = pts[0];
                  const last = pts[pts.length - 1];

                  const linePath = pts.reduce(
                    (acc, pt, i) => (i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`),
                    ""
                  );
                  const areaPath = `${linePath} L ${last.x} 140 L ${first.x} 140 Z`;

                  return (
                    <>
                      <path d={areaPath} fill="url(#scoreGradient)" />
                      <path
                        d={linePath}
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  );
                })()}

                {/* Interactive Points */}
                {data.performanceTimeline.map((p, i) => {
                  const x =
                    35 +
                    (i / Math.max(data.performanceTimeline.length - 1, 1)) * 545;
                  const y = 140 - (p.percentage / 100) * 120;
                  const isHovered = hoveredPoint === i;

                  return (
                    <g
                      key={p.id}
                      onMouseEnter={() => setHoveredPoint(i)}
                      onMouseLeave={() => setHoveredPoint(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={isHovered ? 6 : 4}
                        className={`${
                          isHovered
                            ? "fill-primary stroke-background stroke-2 shadow-lg"
                            : "fill-background stroke-primary stroke-2"
                        } transition-all`}
                      />

                      {/* Floating tooltip on hover */}
                      {isHovered && (
                        <g>
                          <rect
                            x={Math.min(Math.max(x - 50, 10), 500)}
                            y={Math.max(y - 36, 4)}
                            width="100"
                            height="28"
                            rx="6"
                            className="fill-popover stroke-border shadow-md"
                          />
                          <text
                            x={Math.min(Math.max(x - 50, 10), 500) + 50}
                            y={Math.max(y - 36, 4) + 18}
                            textAnchor="middle"
                            className="fill-popover-foreground text-[10px] font-bold"
                          >
                            {p.percentage}% ({p.score}/{p.totalMarks})
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* X-axis labels */}
            <div className="flex justify-between pl-8 pr-2 pt-2 text-[10px] text-muted-foreground">
              {data.performanceTimeline.map((p) => (
                <span key={p.id} className="truncate max-w-[80px] text-center">
                  {p.date}
                </span>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* ── 6. Two-Column Split: Active/Upcoming Exams & Analysis ─── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Active & Upcoming Exams Queue */}
        <Card className="border-border/60 bg-card shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <div className="flex items-center justify-between">
              <CardTitle className="font-[Rasa] text-lg font-bold flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                Active & Upcoming Exams
              </CardTitle>
              <Link href="/dashboard/student/exams">
                <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs text-primary font-semibold">
                  View All
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {filteredUpcomingExams.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-foreground">You are all caught up!</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  No upcoming or active exams scheduled right now. Check back when teachers assign tests.
                </p>
              </div>
            ) : (
              filteredUpcomingExams.map((exam) => (
                <div
                  key={exam.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 transition-all hover:border-primary/40 ${
                    exam.isLive
                      ? "border-emerald-500/40 bg-emerald-500/5 dark:bg-emerald-950/20"
                      : exam.canResume
                      ? "border-amber-500/40 bg-amber-500/5 dark:bg-amber-950/20"
                      : "border-border/60 bg-background/60"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-foreground">{exam.title}</h4>
                      {exam.isLive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 animate-pulse border border-emerald-500/30">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Live Now
                        </span>
                      ) : (
                        <Badge variant="outline" className={`text-[10px] ${STATUS_BADGE[exam.submissionStatus]}`}>
                          {exam.submissionStatus.replace("_", " ")}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{exam.subjectName}</span>
                      <span>•</span>
                      <span>{exam.totalMarks} Marks</span>
                      {exam.duration && (
                        <>
                          <span>•</span>
                          <span>{exam.duration} mins</span>
                        </>
                      )}
                      <span>•</span>
                      <span>
                        Deadline:{" "}
                        {new Date(exam.endTime).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {exam.canStart && (
                      <Button
                        size="sm"
                        disabled={startingExamId === exam.assignmentId}
                        onClick={() => handleQuickStart(exam.assignmentId)}
                        className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        {startingExamId === exam.assignmentId ? "Starting..." : "Start Test"}
                      </Button>
                    )}
                    {exam.canResume && (
                      <Button
                        size="sm"
                        onClick={() => router.push(`/dashboard/student/exams/${exam.id}`)}
                        className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-8"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Resume Test
                      </Button>
                    )}
                    {!exam.canStart && !exam.canResume && (
                      <Badge variant="outline" className="text-xs text-muted-foreground">
                        Opens Soon
                      </Badge>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Right: Question Accuracy & Difficulty Breakdown */}
        <Card className="border-border/60 bg-card shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="font-[Rasa] text-lg font-bold flex items-center gap-2">
              <Target className="h-4 w-4 text-secondary" />
              Skill & Question Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-6">
            {/* Difficulty Accuracy horizontal bars */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Accuracy by Difficulty Level
              </h4>
              <div className="space-y-3">
                {data.difficultyStats.map((d) => (
                  <div key={d.difficulty} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">{d.label}</span>
                      <span className="text-muted-foreground font-medium">
                        {d.correctQuestions} / {d.totalQuestions} ({d.accuracyPercent}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60 dark:bg-muted/30">
                      <div
                        className={`h-full rounded-full ${d.barColor} transition-all duration-500`}
                        style={{ width: `${d.accuracyPercent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Question Type Split (MCQ vs Subjective) */}
            <div className="border-t border-border/50 pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Question Format Analysis
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-3 dark:bg-sky-950/20">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                    <CheckCircle2 className="h-4 w-4" />
                    MCQ Format
                  </div>
                  <p className="font-[Rasa] mt-1.5 text-2xl font-bold text-foreground">
                    {data.questionTypeStats.mcq.accuracyPercent}%
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {data.questionTypeStats.mcq.correct} correct of {data.questionTypeStats.mcq.attempted} Qs
                  </p>
                </div>

                <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-3 dark:bg-purple-950/20">
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-700 dark:text-purple-300">
                    <FileText className="h-4 w-4" />
                    Subjective Format
                  </div>
                  <p className="font-[Rasa] mt-1.5 text-2xl font-bold text-foreground">
                    {data.questionTypeStats.subjective.percent}%
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {data.questionTypeStats.subjective.earnedMarks} / {data.questionTypeStats.subjective.totalMarks} marks
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── 7. Recent Submissions & Graded Papers ───────────────── */}
      <Card className="border-border/60 bg-card shadow-sm">
        <CardHeader className="pb-3 border-b border-border/40">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="font-[Rasa] text-xl font-bold flex items-center gap-2">
                <Award className="h-5 w-5 text-emerald-500" />
                Recent Graded Papers & Results
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Detailed scores and review history of your submitted tests.
              </p>
            </div>
            <Link href="/dashboard/student/results">
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold">
                All Results
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredResults.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-muted-foreground">
                No completed results found for the selected filter.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {filteredResults.map((r) => {
                const gradeMeta = GRADE_COLORS[r.grade] || GRADE_COLORS["—"];
                return (
                  <div
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 transition-all hover:bg-muted/30"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-foreground">
                          {r.assignmentTitle}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {r.subjectName}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {r.paperTitle} • Submitted on{" "}
                        {r.submittedAt
                          ? new Date(r.submittedAt).toLocaleDateString("en-IN", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "—"}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Score Breakdown Pill */}
                      <div className="text-right">
                        <div className="flex items-baseline justify-end gap-1.5">
                          <span className="font-[Rasa] text-xl font-bold text-foreground">
                            {r.score}
                          </span>
                          <span className="text-xs text-muted-foreground">/ {r.totalMarks}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">{r.percentage}% overall</p>
                      </div>

                      {/* Grade Badge */}
                      <Badge
                        variant="outline"
                        className={`font-bold px-2.5 py-1 text-xs ${gradeMeta.bg} ${gradeMeta.text} ${gradeMeta.border}`}
                      >
                        Grade {r.grade}
                      </Badge>

                      <Link href={`/dashboard/student/results`}>
                        <Button variant="ghost" size="sm" className="h-8 text-xs font-semibold text-primary">
                          View
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── 8. Gamified Achievements & Milestones ────────────────── */}
      <div>
        <div className="mb-4">
          <h2 className="font-[Rasa] text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            Learning Milestones & Achievements
          </h2>
          <p className="text-xs text-muted-foreground">
            Badges earned as you take exams, improve accuracy, and master topics.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {data.achievements.map((badge) => (
            <Card
              key={badge.id}
              className={`p-4 text-center transition-all ${
                badge.unlocked
                  ? "border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-card to-card shadow-sm hover:scale-105"
                  : "border-border/40 bg-muted/20 opacity-60"
              }`}
            >
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
                  badge.unlocked
                    ? "bg-amber-500/20 text-amber-600 dark:text-amber-300 shadow-inner"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {badge.icon === "trophy" && <Trophy className="h-6 w-6" />}
                {badge.icon === "target" && <Target className="h-6 w-6" />}
                {badge.icon === "zap" && <Zap className="h-6 w-6" />}
                {badge.icon === "book" && <BookOpen className="h-6 w-6" />}
                {badge.icon === "star" && <Star className="h-6 w-6" />}
                {badge.icon === "clock" && <Clock className="h-6 w-6" />}
              </div>

              <h4 className="mt-3 text-xs font-bold text-foreground truncate">{badge.title}</h4>
              <p className="mt-1 text-[10px] text-muted-foreground line-clamp-2 leading-relaxed">
                {badge.description}
              </p>

              <div className="mt-2.5">
                {badge.unlocked ? (
                  <Badge variant="outline" className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px] font-bold py-0">
                    Unlocked
                  </Badge>
                ) : (
                  <span className="text-[10px] font-medium text-muted-foreground flex items-center justify-center gap-1">
                    <Lock className="h-3 w-3" />
                    {badge.progressText || "Locked"}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

