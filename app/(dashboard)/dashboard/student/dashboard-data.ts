// ============================================================
//  Student Dashboard — Data Layer
//
//  Aggregates personal academic analytics for the logged-in student:
//  - Enrolled class & school metadata
//  - Assignments, upcoming exams & submissions
//  - Scores, averages, grades & accuracy
//  - Subject-wise performance & mastery
//  - Difficulty & question-type breakdowns
//  - Chronological performance trend
//  - Gamified achievement milestones
// ============================================================

import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export type StudentMetricSummary = {
  totalAssigned: number;
  completedCount: number;
  inProgressCount: number;
  upcomingCount: number;
  averageScorePercent: number;
  bestScorePercent: number;
  totalMarksEarned: number;
  totalMarksPossible: number;
  passedCount: number;
  passRatePercent: number;
  overallGrade: string;
  mcqAccuracyPercent: number;
};

export type SubjectPerformance = {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  examsCount: number;
  averagePercent: number;
  bestPercent: number;
  colorScheme: {
    bg: string;
    text: string;
    bar: string;
    border: string;
    gradient: string;
  };
  status: "Mastered" | "Proficient" | "Developing" | "Needs Focus";
};

export type DifficultyStat = {
  difficulty: "EASY" | "MEDIUM" | "HARD";
  label: string;
  totalQuestions: number;
  correctQuestions: number;
  accuracyPercent: number;
  barColor: string;
};

export type UpcomingExamItem = {
  id: string;
  assignmentId: string;
  title: string;
  subjectName: string;
  type: string;
  startTime: string;
  endTime: string;
  duration: number | null;
  totalMarks: number;
  submissionStatus: string;
  isLive: boolean;
  canStart: boolean;
  canResume: boolean;
};

export type RecentResultItem = {
  id: string;
  assignmentTitle: string;
  paperTitle: string;
  subjectName: string;
  score: number;
  totalMarks: number;
  percentage: number;
  grade: string;
  submittedAt: string | null;
  status: string;
  mcqScore: number;
  subjectiveScore: number;
};

export type ScoreTrendPoint = {
  id: string;
  title: string;
  subjectName: string;
  score: number;
  totalMarks: number;
  percentage: number;
  date: string;
};

export type AchievementBadge = {
  id: string;
  title: string;
  description: string;
  icon: "trophy" | "target" | "zap" | "book" | "clock" | "star";
  unlocked: boolean;
  progressText?: string;
};

export type StudentDashboardData = {
  student: {
    id: string;
    name: string;
    email: string;
    className: string | null;
    schoolName: string;
  };
  metrics: StudentMetricSummary;
  subjectStats: SubjectPerformance[];
  difficultyStats: DifficultyStat[];
  questionTypeStats: {
    mcq: { attempted: number; correct: number; accuracyPercent: number };
    subjective: { attempted: number; earnedMarks: number; totalMarks: number; percent: number };
  };
  upcomingExams: UpcomingExamItem[];
  recentResults: RecentResultItem[];
  performanceTimeline: ScoreTrendPoint[];
  achievements: AchievementBadge[];
};

const SUBJECT_COLOR_PALETTES = [
  {
    bg: "bg-violet-500/10 dark:bg-violet-500/20",
    text: "text-violet-700 dark:text-violet-300",
    bar: "bg-violet-500",
    border: "border-violet-500/30",
    gradient: "from-violet-500/15 via-purple-500/5 to-transparent dark:from-violet-950/40 dark:via-purple-950/10",
  },
  {
    bg: "bg-emerald-500/10 dark:bg-emerald-500/20",
    text: "text-emerald-700 dark:text-emerald-300",
    bar: "bg-emerald-500",
    border: "border-emerald-500/30",
    gradient: "from-emerald-500/15 via-teal-500/5 to-transparent dark:from-emerald-950/40 dark:via-teal-950/10",
  },
  {
    bg: "bg-amber-500/10 dark:bg-amber-500/20",
    text: "text-amber-700 dark:text-amber-300",
    bar: "bg-amber-500",
    border: "border-amber-500/30",
    gradient: "from-amber-500/15 via-orange-500/5 to-transparent dark:from-amber-950/40 dark:via-orange-950/10",
  },
  {
    bg: "bg-sky-500/10 dark:bg-sky-500/20",
    text: "text-sky-700 dark:text-sky-300",
    bar: "bg-sky-500",
    border: "border-sky-500/30",
    gradient: "from-sky-500/15 via-blue-500/5 to-transparent dark:from-sky-950/40 dark:via-blue-950/10",
  },
  {
    bg: "bg-rose-500/10 dark:bg-rose-500/20",
    text: "text-rose-700 dark:text-rose-300",
    bar: "bg-rose-500",
    border: "border-rose-500/30",
    gradient: "from-rose-500/15 via-pink-500/5 to-transparent dark:from-rose-950/40 dark:via-pink-950/10",
  },
  {
    bg: "bg-indigo-500/10 dark:bg-indigo-500/20",
    text: "text-indigo-700 dark:text-indigo-300",
    bar: "bg-indigo-500",
    border: "border-indigo-500/30",
    gradient: "from-indigo-500/15 via-blue-500/5 to-transparent dark:from-indigo-950/40 dark:via-blue-950/10",
  },
];

function calculateGrade(percentage: number): string {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  return "F";
}

function getMasteryStatus(percent: number): "Mastered" | "Proficient" | "Developing" | "Needs Focus" {
  if (percent >= 80) return "Mastered";
  if (percent >= 65) return "Proficient";
  if (percent >= 50) return "Developing";
  return "Needs Focus";
}

export async function getStudentDashboard(): Promise<StudentDashboardData> {
  const session = await requireSession();
  return fetchStudentDashboardData(
    session.id,
    session.schoolId,
    session.name || undefined,
    session.email
  );
}

export async function fetchStudentDashboardData(
  studentId: string,
  schoolId: string,
  fallbackName?: string,
  fallbackEmail?: string
): Promise<StudentDashboardData> {
  // Load student profile & class metadata
  const user = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      name: true,
      email: true,
      classLevelId: true,
      classLevel: { select: { id: true, name: true } },
      school: { select: { id: true, name: true, slug: true } },
    },
  });

  const studentName = user?.name || fallbackName || "Student";
  const studentEmail = user?.email || fallbackEmail || "";
  const className = user?.classLevel?.name || null;
  const schoolName = user?.school?.name || "School Portal";
  const schoolSlug = user?.school?.slug || "";

  // If student belongs to a classLevel, make sure NOT_STARTED submissions exist
  // for any class-wide assignments created for their class
  if (user?.classLevelId) {
    const classAssignments = await prisma.paperAssignment.findMany({
      where: {
        schoolId,
        classLevelId: user.classLevelId,
      },
      select: { id: true },
    });

    if (classAssignments.length > 0) {
      const existingSubmissions = await prisma.studentSubmission.findMany({
        where: {
          studentId,
          assignmentId: { in: classAssignments.map((a) => a.id) },
        },
        select: { assignmentId: true },
      });

      const existingSet = new Set(existingSubmissions.map((s) => s.assignmentId));
      const missingAssignments = classAssignments.filter((a) => !existingSet.has(a.id));

      if (missingAssignments.length > 0) {
        await prisma.studentSubmission
          .createMany({
            data: missingAssignments.map((a) => ({
              assignmentId: a.id,
              studentId,
              status: "NOT_STARTED",
            })),
          })
          .catch(() => {});
      }
    }
  }

  // Fetch all submissions for this student with assignments, papers, subjects, and answers
  const submissions = await prisma.studentSubmission.findMany({
    where: { studentId },
    include: {
      assignment: {
        include: {
          paper: {
            include: {
              subject: { select: { id: true, name: true, code: true } },
              sections: {
                include: {
                  questions: {
                    select: {
                      questionId: true,
                      marksOverride: true,
                      question: {
                        select: {
                          id: true,
                          questionType: true,
                          difficulty: true,
                          marks: true,
                          subjectId: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      answers: {
        select: {
          questionId: true,
          awardedMarks: true,
          gradedAt: true,
          question: {
            select: {
              id: true,
              questionType: true,
              difficulty: true,
              marks: true,
              subjectId: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();

  // 1. Compute summary stats
  const totalAssigned = submissions.length;
  const completedSubmissions = submissions.filter(
    (s) => s.status === "SUBMITTED" || s.status === "AUTO_SUBMITTED"
  );
  const inProgressSubmissions = submissions.filter((s) => s.status === "IN_PROGRESS");
  const upcomingSubmissions = submissions.filter(
    (s) => s.status === "NOT_STARTED" && new Date(s.assignment.endTime) > now
  );

  let totalMarksEarned = 0;
  let totalMarksPossible = 0;
  let passedCount = 0;
  let bestScorePercent = 0;

  for (const s of completedSubmissions) {
    const score = s.totalScore ?? 0;
    const paperTotal = s.assignment.paper.totalMarks || 100;
    const passingMarks = s.assignment.paper.passingMarks ?? paperTotal * 0.4;

    totalMarksEarned += score;
    totalMarksPossible += paperTotal;

    const percent = Math.min(100, Math.round((score / paperTotal) * 100));
    if (percent > bestScorePercent) {
      bestScorePercent = percent;
    }

    if (score >= passingMarks) {
      passedCount++;
    }
  }

  const averageScorePercent =
    totalMarksPossible > 0
      ? Math.round((totalMarksEarned / totalMarksPossible) * 100)
      : completedSubmissions.length > 0
      ? Math.round(
          completedSubmissions.reduce(
            (sum, s) =>
              sum +
              ((s.totalScore ?? 0) / (s.assignment.paper.totalMarks || 100)) * 100,
            0
          ) / completedSubmissions.length
        )
      : 0;

  const passRatePercent =
    completedSubmissions.length > 0
      ? Math.round((passedCount / completedSubmissions.length) * 100)
      : 0;

  const overallGrade = completedSubmissions.length > 0 ? calculateGrade(averageScorePercent) : "—";

  // 2. Question-level breakdown (MCQ vs Subjective, and Difficulties)
  let totalMcqAttempted = 0;
  let totalMcqCorrect = 0;

  let totalSubjAttempted = 0;
  let totalSubjEarned = 0;
  let totalSubjPossible = 0;

  const difficultyBuckets: Record<
    "EASY" | "MEDIUM" | "HARD",
    { total: number; correct: number }
  > = {
    EASY: { total: 0, correct: 0 },
    MEDIUM: { total: 0, correct: 0 },
    HARD: { total: 0, correct: 0 },
  };

  for (const s of completedSubmissions) {
    for (const a of s.answers) {
      if (!a.question) continue;
      const awarded = a.awardedMarks ?? 0;
      const possible = a.question.marks || 1;
      const isFullMarks = awarded >= possible;

      // Difficulty
      const diff = a.question.difficulty as "EASY" | "MEDIUM" | "HARD";
      if (difficultyBuckets[diff]) {
        difficultyBuckets[diff].total++;
        if (isFullMarks) difficultyBuckets[diff].correct++;
      }

      // Question type
      if (a.question.questionType === "MCQ") {
        totalMcqAttempted++;
        if (isFullMarks) totalMcqCorrect++;
      } else {
        totalSubjAttempted++;
        totalSubjEarned += awarded;
        totalSubjPossible += possible;
      }
    }
  }

  const mcqAccuracyPercent =
    totalMcqAttempted > 0 ? Math.round((totalMcqCorrect / totalMcqAttempted) * 100) : 0;

  const subjectivePercent =
    totalSubjPossible > 0 ? Math.round((totalSubjEarned / totalSubjPossible) * 100) : 0;

  // 3. Subject-wise performance grouping
  const subjectMap = new Map<
    string,
    {
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      exams: Array<{ score: number; total: number }>;
    }
  >();

  for (const s of completedSubmissions) {
    const subj = s.assignment.paper.subject;
    const subjId = subj?.id || "general";
    const subjName = subj?.name || "General";
    const subjCode = subj?.code || subjName.slice(0, 4).toUpperCase();

    const entry = subjectMap.get(subjId) || {
      subjectId: subjId,
      subjectName: subjName,
      subjectCode: subjCode,
      exams: [],
    };

    entry.exams.push({
      score: s.totalScore ?? 0,
      total: s.assignment.paper.totalMarks || 100,
    });
    subjectMap.set(subjId, entry);
  }

  const subjectStats: SubjectPerformance[] = Array.from(subjectMap.values()).map(
    (item, index) => {
      const palette = SUBJECT_COLOR_PALETTES[index % SUBJECT_COLOR_PALETTES.length];
      const examsCount = item.exams.length;
      const totalEarned = item.exams.reduce((sum, e) => sum + e.score, 0);
      const totalMax = item.exams.reduce((sum, e) => sum + e.total, 0);
      const averagePercent = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;

      const bestPercent = item.exams.reduce((max, e) => {
        const pct = e.total > 0 ? Math.round((e.score / e.total) * 100) : 0;
        return Math.max(max, pct);
      }, 0);

      return {
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        subjectCode: item.subjectCode,
        examsCount,
        averagePercent,
        bestPercent,
        colorScheme: palette,
        status: getMasteryStatus(averagePercent),
      };
    }
  );

  // If student has no completed subject exams yet, list subjects from upcoming papers
  if (subjectStats.length === 0) {
    const seenSubjects = new Set<string>();
    submissions.forEach((s, idx) => {
      const subj = s.assignment.paper.subject;
      if (subj && !seenSubjects.has(subj.id)) {
        seenSubjects.add(subj.id);
        const palette = SUBJECT_COLOR_PALETTES[idx % SUBJECT_COLOR_PALETTES.length];
        subjectStats.push({
          subjectId: subj.id,
          subjectName: subj.name,
          subjectCode: subj.code || subj.name.slice(0, 4).toUpperCase(),
          examsCount: 0,
          averagePercent: 0,
          bestPercent: 0,
          colorScheme: palette,
          status: "Developing",
        });
      }
    });
  }

  // 4. Difficulty stats array
  const difficultyStats: DifficultyStat[] = [
    {
      difficulty: "EASY",
      label: "Easy Questions",
      totalQuestions: difficultyBuckets.EASY.total,
      correctQuestions: difficultyBuckets.EASY.correct,
      accuracyPercent:
        difficultyBuckets.EASY.total > 0
          ? Math.round((difficultyBuckets.EASY.correct / difficultyBuckets.EASY.total) * 100)
          : 0,
      barColor: "bg-emerald-500",
    },
    {
      difficulty: "MEDIUM",
      label: "Medium Questions",
      totalQuestions: difficultyBuckets.MEDIUM.total,
      correctQuestions: difficultyBuckets.MEDIUM.correct,
      accuracyPercent:
        difficultyBuckets.MEDIUM.total > 0
          ? Math.round((difficultyBuckets.MEDIUM.correct / difficultyBuckets.MEDIUM.total) * 100)
          : 0,
      barColor: "bg-amber-500",
    },
    {
      difficulty: "HARD",
      label: "Hard Questions",
      totalQuestions: difficultyBuckets.HARD.total,
      correctQuestions: difficultyBuckets.HARD.correct,
      accuracyPercent:
        difficultyBuckets.HARD.total > 0
          ? Math.round((difficultyBuckets.HARD.correct / difficultyBuckets.HARD.total) * 100)
          : 0,
      barColor: "bg-rose-500",
    },
  ];

  // 5. Upcoming & Active exams queue
  const upcomingExams: UpcomingExamItem[] = submissions
    .filter((s) => s.status === "NOT_STARTED" || s.status === "IN_PROGRESS")
    .map((s) => {
      const start = new Date(s.assignment.startTime);
      const end = new Date(s.assignment.endTime);
      const isLive = s.assignment.status === "ACTIVE" && start <= now && now <= end;
      const canStart = s.status === "NOT_STARTED" && isLive;
      const canResume = s.status === "IN_PROGRESS" && now <= end;

      return {
        id: s.id,
        assignmentId: s.assignmentId,
        title: s.assignment.title,
        subjectName: s.assignment.paper.subject?.name || "General",
        type: s.assignment.type,
        startTime: s.assignment.startTime.toISOString(),
        endTime: s.assignment.endTime.toISOString(),
        duration: s.assignment.paper.duration,
        totalMarks: s.assignment.paper.totalMarks,
        submissionStatus: s.status,
        isLive,
        canStart,
        canResume,
      };
    })
    .sort((a, b) => new Date(a.endTime).getTime() - new Date(b.endTime).getTime())
    .slice(0, 6);

  // 6. Recent results list
  const recentResults: RecentResultItem[] = completedSubmissions
    .slice(0, 6)
    .map((s) => {
      const score = s.totalScore ?? 0;
      const totalMarks = s.assignment.paper.totalMarks || 100;
      const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
      const grade = calculateGrade(percentage);

      const mcqScore = s.answers
        .filter((a) => a.question?.questionType === "MCQ")
        .reduce((sum, a) => sum + (a.awardedMarks ?? 0), 0);

      const subjectiveScore = s.answers
        .filter((a) => a.question?.questionType !== "MCQ")
        .reduce((sum, a) => sum + (a.awardedMarks ?? 0), 0);

      return {
        id: s.id,
        assignmentTitle: s.assignment.title,
        paperTitle: s.assignment.paper.title,
        subjectName: s.assignment.paper.subject?.name || "General",
        score,
        totalMarks,
        percentage,
        grade,
        submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
        status: s.status,
        mcqScore,
        subjectiveScore,
      };
    });

  // 7. Chronological timeline for score trend
  const performanceTimeline: ScoreTrendPoint[] = completedSubmissions
    .filter((s) => s.submittedAt !== null)
    .sort(
      (a, b) =>
        new Date(a.submittedAt!).getTime() - new Date(b.submittedAt!).getTime()
    )
    .slice(-10)
    .map((s) => {
      const score = s.totalScore ?? 0;
      const total = s.assignment.paper.totalMarks || 100;
      const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
      return {
        id: s.id,
        title: s.assignment.title,
        subjectName: s.assignment.paper.subject?.name || "General",
        score,
        totalMarks: total,
        percentage,
        date: s.submittedAt
          ? new Date(s.submittedAt).toLocaleDateString("en-IN", {
              month: "short",
              day: "numeric",
            })
          : "",
      };
    });

  // 8. Dynamic Achievements
  const achievements: AchievementBadge[] = [
    {
      id: "first_exam",
      title: "First Step",
      description: "Complete your first exam submission",
      icon: "zap",
      unlocked: completedSubmissions.length >= 1,
      progressText: `${Math.min(completedSubmissions.length, 1)} / 1`,
    },
    {
      id: "high_flyer",
      title: "High Flyer",
      description: "Score 90% or above on any paper",
      icon: "trophy",
      unlocked: bestScorePercent >= 90,
      progressText: bestScorePercent >= 90 ? "Unlocked!" : `Best: ${bestScorePercent}%`,
    },
    {
      id: "sharp_shooter",
      title: "Sharp Shooter",
      description: "Achieve 80%+ MCQ objective accuracy",
      icon: "target",
      unlocked: mcqAccuracyPercent >= 80 && totalMcqAttempted >= 5,
      progressText: `${mcqAccuracyPercent}% (${totalMcqAttempted} Qs)`,
    },
    {
      id: "consistent",
      title: "Consistent Learner",
      description: "Complete 3 or more exam assignments",
      icon: "star",
      unlocked: completedSubmissions.length >= 3,
      progressText: `${Math.min(completedSubmissions.length, 3)} / 3`,
    },
    {
      id: "multi_subject",
      title: "Multi-Subject Scholar",
      description: "Complete exams across 2+ distinct subjects",
      icon: "book",
      unlocked: subjectStats.filter((s) => s.examsCount > 0).length >= 2,
      progressText: `${subjectStats.filter((s) => s.examsCount > 0).length} / 2 subjects`,
    },
    {
      id: "speed_demon",
      title: "Active Competitor",
      description: "Currently enrolled with active tests",
      icon: "clock",
      unlocked: upcomingExams.length > 0 || completedSubmissions.length > 0,
      progressText: `${upcomingExams.length} active`,
    },
  ];

  return {
    student: {
      id: studentId,
      name: studentName,
      email: studentEmail,
      className,
      schoolName,
    },
    metrics: {
      totalAssigned,
      completedCount: completedSubmissions.length,
      inProgressCount: inProgressSubmissions.length,
      upcomingCount: upcomingSubmissions.length,
      averageScorePercent,
      bestScorePercent,
      totalMarksEarned,
      totalMarksPossible,
      passedCount,
      passRatePercent,
      overallGrade,
      mcqAccuracyPercent,
    },
    subjectStats,
    difficultyStats,
    questionTypeStats: {
      mcq: {
        attempted: totalMcqAttempted,
        correct: totalMcqCorrect,
        accuracyPercent: mcqAccuracyPercent,
      },
      subjective: {
        attempted: totalSubjAttempted,
        earnedMarks: totalSubjEarned,
        totalMarks: totalSubjPossible,
        percent: subjectivePercent,
      },
    },
    upcomingExams,
    recentResults,
    performanceTimeline,
    achievements,
  };
}

