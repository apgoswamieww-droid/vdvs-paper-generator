import type { Metadata } from "next";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../../scope";
import { StudentProfileHeader } from "./student-profile-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  GraduationCap,
  User,
  Users,
  MapPin,
  HeartPulse,
  Award,
  Phone,
  Mail,
  Calendar,
  BookOpen,
  FileText,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { formatDateISO } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const student = await prisma.user.findUnique({
    where: { id },
    select: { name: true, email: true },
  });
  return {
    title: student ? `${student.name || student.email} - Student Profile` : "Student Profile",
  };
}

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const { id } = await params;
  const queryParams = await searchParams;
  const scope = await resolveAdminScope(queryParams.schoolId);

  const student = await prisma.user.findFirst({
    where: { id, schoolId: scope.schoolId, role: "STUDENT" },
    include: {
      classLevel: true,
      studentProfile: true,
      submissions: {
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          assignment: {
            include: {
              paper: {
                select: { title: true, totalMarks: true, subject: { select: { name: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!student) {
    notFound();
  }

  const profile = student.studentProfile;
  const submissions = student.submissions;

  // Stats calculation
  const totalSubmissions = submissions.length;
  const completedSubmissions = submissions.filter((s) => s.status === "SUBMITTED" || s.status === "AUTO_SUBMITTED");
  const averageScore = completedSubmissions.length > 0
    ? Math.round(
        completedSubmissions.reduce((acc, curr) => acc + (curr.totalScore ?? 0), 0) /
          completedSubmissions.length
      )
    : null;

  return (
    <div className="container mx-auto py-6 max-w-6xl space-y-6">
      {/* Header Card */}
      <StudentProfileHeader
        student={{
          id: student.id,
          name: student.name,
          email: student.email,
          avatarUrl: student.avatarUrl,
          isActive: student.isActive,
          className: student.classLevel?.name ?? null,
          rollNumber: profile?.rollNumber ?? null,
          admissionNumber: profile?.admissionNumber ?? null,
          section: profile?.section ?? null,
        }}
      />

      {/* Quick Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Class & Roll</CardTitle>
            <GraduationCap className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {student.classLevel?.name || "Unassigned"}
              {profile?.section ? ` (${profile.section})` : ""}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Roll No: {profile?.rollNumber || "Not set"}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">GR / Admission No.</CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{profile?.admissionNumber || "Not recorded"}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Year: {profile?.academicYear || "Current"}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Exams & Assignments</CardTitle>
            <FileText className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{totalSubmissions} Taken</div>
            <p className="text-xs text-muted-foreground mt-1">
              {completedSubmissions.length} Completed
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Average Score</CardTitle>
            <Award className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {averageScore !== null ? `${averageScore} Marks` : "No exams yet"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Overall academic performance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Layout */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-muted/60 p-1">
          <TabsTrigger value="overview">Personal & Contact</TabsTrigger>
          <TabsTrigger value="academic">Academic & Schooling</TabsTrigger>
          <TabsTrigger value="parents">Parents & Guardians</TabsTrigger>
          <TabsTrigger value="medical">Medical & Health</TabsTrigger>
          <TabsTrigger value="exams">Exams & Results ({totalSubmissions})</TabsTrigger>
        </TabsList>

        {/* TAB 1: Personal & Contact */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  Personal Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Full Legal Name:</span>
                  <span className="font-medium text-foreground">{student.name || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Gender:</span>
                  <span className="font-medium text-foreground capitalize">{profile?.gender?.toLowerCase() || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Date of Birth:</span>
                  <span className="font-medium text-foreground">
                    {profile?.dateOfBirth ? formatDateISO(profile.dateOfBirth) : "-"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Blood Group:</span>
                  <span className="font-medium text-foreground">{profile?.bloodGroup || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Category / Quota:</span>
                  <span className="font-medium text-foreground">{profile?.category || "General"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Religion:</span>
                  <span className="font-medium text-foreground">{profile?.religion || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Caste / Sub-caste:</span>
                  <span className="font-medium text-foreground">{profile?.caste || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Mother Tongue:</span>
                  <span className="font-medium text-foreground">{profile?.motherTongue || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Aadhaar / National ID:</span>
                  <span className="font-medium text-foreground font-mono">{profile?.nationalId || "-"}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Address & Contact Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Login Email:</span>
                  <span className="font-medium text-foreground">{student.email}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Student Phone:</span>
                  <span className="font-medium text-foreground">{profile?.phoneNumber || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Alternate Phone:</span>
                  <span className="font-medium text-foreground">{profile?.alternatePhone || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Street Address:</span>
                  <span className="font-medium text-foreground text-right max-w-[240px]">
                    {profile?.address || "-"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">City:</span>
                  <span className="font-medium text-foreground">{profile?.city || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">State:</span>
                  <span className="font-medium text-foreground">{profile?.state || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Pincode:</span>
                  <span className="font-medium text-foreground font-mono">{profile?.pincode || "-"}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: Academic & Schooling */}
        <TabsContent value="academic" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-primary" />
                  Enrollment Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Current Class:</span>
                  <span className="font-medium text-foreground">{student.classLevel?.name || "Not assigned"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Section:</span>
                  <span className="font-medium text-foreground">{profile?.section || "A"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Roll Number:</span>
                  <span className="font-medium text-foreground">{profile?.rollNumber || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Admission (GR) No:</span>
                  <span className="font-medium text-foreground">{profile?.admissionNumber || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Medium of Study:</span>
                  <span className="font-medium text-foreground capitalize">
                    {profile?.medium?.toLowerCase() || "English"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Stream:</span>
                  <span className="font-medium text-foreground">{profile?.stream || "General"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Academic Year:</span>
                  <span className="font-medium text-foreground">{profile?.academicYear || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Admission Date:</span>
                  <span className="font-medium text-foreground">
                    {profile?.admissionDate ? formatDateISO(profile.admissionDate) : "-"}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary" />
                  Previous Schooling History
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Previous School Name:</span>
                  <span className="font-medium text-foreground">{profile?.previousSchool || "None recorded"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Last Class Completed:</span>
                  <span className="font-medium text-foreground">{profile?.previousClass || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Transfer Certificate (TC) No:</span>
                  <span className="font-medium text-foreground font-mono">{profile?.transferCertNo || "-"}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 3: Parents & Guardians */}
        <TabsContent value="parents" className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {/* Father */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Father&apos;s Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Name</p>
                  <p className="font-medium">{profile?.fatherName || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p className="font-medium">{profile?.fatherPhone || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-medium">{profile?.fatherEmail || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Occupation</p>
                  <p className="font-medium">{profile?.fatherOccupation || "-"}</p>
                </div>
              </CardContent>
            </Card>

            {/* Mother */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Mother&apos;s Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Name</p>
                  <p className="font-medium">{profile?.motherName || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p className="font-medium">{profile?.motherPhone || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-medium">{profile?.motherEmail || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Occupation</p>
                  <p className="font-medium">{profile?.motherOccupation || "-"}</p>
                </div>
              </CardContent>
            </Card>

            {/* Emergency / Guardian */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" />
                  Emergency & Guardian
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Emergency Contact</p>
                  <p className="font-medium">
                    {profile?.emergencyContact || "-"} ({profile?.emergencyRelation || "Parent"})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Emergency Phone</p>
                  <p className="font-medium">{profile?.emergencyPhone || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Local Guardian Name</p>
                  <p className="font-medium">
                    {profile?.guardianName || "-"} {profile?.guardianRelation ? `(${profile.guardianRelation})` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Guardian Phone</p>
                  <p className="font-medium">{profile?.guardianPhone || "-"}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 4: Medical */}
        <TabsContent value="medical" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <HeartPulse className="h-4 w-4 text-primary" />
                Medical Information & Allergies
              </CardTitle>
              <CardDescription>
                Emergency health guidelines and allergy flags on record.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Known Allergies:
                </span>
                <p className="mt-1 text-sm font-medium">
                  {profile?.allergies || "No allergies documented"}
                </p>
              </div>

              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Special Medical Notes:
                </span>
                <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">
                  {profile?.medicalNotes || "No special health notes documented."}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: Exams & Submissions */}
        <TabsContent value="exams" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" />
                Assessment History
              </CardTitle>
              <CardDescription>
                Exams, tests, and homework submitted by this student.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {submissions.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No exam submissions recorded for this student yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs font-semibold text-muted-foreground">
                        <th className="pb-3">Paper / Exam</th>
                        <th className="pb-3">Subject</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3 text-right">Score</th>
                        <th className="pb-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {submissions.map((sub) => {
                        const totalMarks = sub.assignment.paper?.totalMarks ?? 100;
                        const score = sub.totalScore ?? 0;
                        const pct = Math.round((score / totalMarks) * 100);

                        return (
                          <tr key={sub.id} className="hover:bg-muted/30">
                            <td className="py-3 font-medium">
                              {sub.assignment.paper?.title || "Exam Paper"}
                            </td>
                            <td className="py-3 text-muted-foreground">
                              {sub.assignment.paper?.subject?.name || "-"}
                            </td>
                            <td className="py-3">
                              <Badge
                                variant={
                                  sub.status === "SUBMITTED" || sub.status === "AUTO_SUBMITTED"
                                    ? "default"
                                    : "outline"
                                }
                                className="text-[11px]"
                              >
                                {sub.status.replace("_", " ")}
                              </Badge>
                            </td>
                            <td className="py-3 text-right font-medium">
                              {sub.totalScore !== null ? (
                                <span>
                                  {sub.totalScore} / {totalMarks} ({pct}%)
                                </span>
                              ) : (
                                <span className="text-muted-foreground">Pending</span>
                              )}
                            </td>
                            <td className="py-3 text-right text-muted-foreground text-xs">
                              {formatDateISO(sub.submittedAt ?? sub.createdAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

