import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "../../scope";
import { TeacherProfileHeader } from "./teacher-profile-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Briefcase,
  User,
  MapPin,
  FileText,
  BookOpen,
  Calendar,
  Clock,
  Phone,
  Mail,
  Award,
} from "lucide-react";
import { formatDateISO } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const teacher = await prisma.user.findUnique({
    where: { id },
    select: { name: true, email: true },
  });
  return {
    title: teacher ? `${teacher.name || teacher.email} - Faculty Profile` : "Teacher Profile",
  };
}

export default async function TeacherDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ schoolId?: string }>;
}) {
  const { id } = await params;
  const queryParams = await searchParams;
  const scope = await resolveAdminScope(queryParams.schoolId);

  const teacher = await prisma.user.findFirst({
    where: { id, schoolId: scope.schoolId, role: "TEACHER" },
    include: {
      teacherProfile: true,
      schoolRole: true,
      assignedSubjects: {
        include: {
          subject: {
            include: {
              classLevel: { select: { name: true } },
            },
          },
        },
      },
      papers: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          title: true,
          status: true,
          totalMarks: true,
          createdAt: true,
          subject: {
            select: {
              name: true,
              classLevel: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!teacher) {
    notFound();
  }

  const profile = teacher.teacherProfile;
  const subjects = teacher.assignedSubjects.map((as) => as.subject);
  const papers = teacher.papers;

  return (
    <div className="container mx-auto py-6 max-w-6xl space-y-6">
      {/* Header */}
      <TeacherProfileHeader
        teacher={{
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          avatarUrl: teacher.avatarUrl,
          isActive: teacher.isActive,
          employeeCode: profile?.employeeCode ?? null,
          designation: profile?.designation ?? null,
          roleName: teacher.schoolRole?.name ?? null,
        }}
      />

      {/* Quick Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Assigned Subjects</CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{subjects.length} Subjects</div>
            <p className="text-xs text-muted-foreground mt-1">Teaching portfolio</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Papers Authored</CardTitle>
            <FileText className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{papers.length} Papers</div>
            <p className="text-xs text-muted-foreground mt-1">Created in Question Bank</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Experience</CardTitle>
            <Award className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{profile?.experienceYears ?? 0} Years</div>
            <p className="text-xs text-muted-foreground mt-1">Professional teaching</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Joined School</CardTitle>
            <Calendar className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {profile?.joiningDate ? formatDateISO(profile.joiningDate) : "Not recorded"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Staff employment date</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-muted/60 p-1">
          <TabsTrigger value="overview">Professional & Bio</TabsTrigger>
          <TabsTrigger value="subjects">Assigned Subjects ({subjects.length})</TabsTrigger>
          <TabsTrigger value="contact">Contact & Address</TabsTrigger>
          <TabsTrigger value="papers">Authored Papers ({papers.length})</TabsTrigger>
        </TabsList>

        {/* TAB 1: Professional & Bio */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-primary" />
                  Employment Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Designation:</span>
                  <span className="font-medium text-foreground">{profile?.designation || "Teacher"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Employee / Staff ID:</span>
                  <span className="font-medium text-foreground font-mono">{profile?.employeeCode || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Qualification:</span>
                  <span className="font-medium text-foreground">{profile?.qualification || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Experience:</span>
                  <span className="font-medium text-foreground">{profile?.experienceYears ?? 0} Years</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">System Role:</span>
                  <span className="font-medium text-foreground">{teacher.schoolRole?.name || "Teacher (Standard)"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Date of Joining:</span>
                  <span className="font-medium text-foreground">
                    {profile?.joiningDate ? formatDateISO(profile.joiningDate) : "-"}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  Personal Information & Bio
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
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
                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Bio & Specialty:
                  </span>
                  <p className="mt-1 text-muted-foreground whitespace-pre-wrap">
                    {profile?.bio || "No biography provided."}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: Assigned Subjects */}
        <TabsContent value="subjects" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                Teaching Portfolio
              </CardTitle>
              <CardDescription>
                Subjects and classes this teacher is currently assigned to create question banks and author exams for.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {subjects.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No subjects assigned to this teacher yet. Click &quot;Edit Profile&quot; to assign curriculum subjects.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {subjects.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between p-3.5 rounded-lg border bg-card/60"
                    >
                      <div>
                        <p className="font-semibold text-sm text-foreground">{sub.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {sub.classLevel?.name || "All Grades"}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        Active
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: Contact & Address */}
        <TabsContent value="contact" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" />
                  Contact Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Login Email:</span>
                  <span className="font-medium text-foreground">{teacher.email}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Mobile Phone:</span>
                  <span className="font-medium text-foreground">{profile?.phoneNumber || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Alternate Phone:</span>
                  <span className="font-medium text-foreground">{profile?.alternatePhone || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Emergency Contact:</span>
                  <span className="font-medium text-foreground">{profile?.emergencyContact || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Emergency Phone:</span>
                  <span className="font-medium text-foreground">{profile?.emergencyPhone || "-"}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Residential Address
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b">
                  <span className="text-muted-foreground">Street:</span>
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

        {/* TAB 4: Papers Authored */}
        <TabsContent value="papers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                Authored Examination Papers
              </CardTitle>
            </CardHeader>
            <CardContent>
              {papers.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No exam papers created by this teacher yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs font-semibold text-muted-foreground">
                        <th className="pb-3">Title</th>
                        <th className="pb-3">Subject</th>
                        <th className="pb-3">Class</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3 text-right">Marks</th>
                        <th className="pb-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {papers.map((p) => (
                        <tr key={p.id} className="hover:bg-muted/30">
                          <td className="py-3 font-medium">
                            <Link
                              href={`/dashboard/papers/${p.id}`}
                              className="hover:underline hover:text-primary transition-colors"
                            >
                              {p.title}
                            </Link>
                          </td>
                          <td className="py-3 text-muted-foreground">{p.subject?.name || "-"}</td>
                          <td className="py-3 text-muted-foreground">{p.subject?.classLevel?.name || "-"}</td>
                          <td className="py-3">
                            <Badge variant="outline" className="text-[11px]">
                              {p.status}
                            </Badge>
                          </td>
                          <td className="py-3 text-right font-medium">{p.totalMarks}</td>
                          <td className="py-3 text-right text-muted-foreground text-xs">
                            {formatDateISO(p.createdAt)}
                          </td>
                        </tr>
                      ))}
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
