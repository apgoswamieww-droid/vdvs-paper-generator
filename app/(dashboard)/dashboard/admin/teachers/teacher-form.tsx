"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Save,
  KeyRound,
  GraduationCap,
  User,
  Users,
  MapPin,
  Briefcase,
  ShieldCheck,
  Eye,
  EyeOff,
  Sparkles,
  Loader2,
  BookOpen,
  Check,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createTeacher, updateTeacher } from "./actions";

export type RoleOption = {
  id: string;
  name: string;
  description: string | null;
};

export type SubjectOption = {
  id: string;
  name: string;
  className: string;
};

export type TeacherInitialData = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  schoolRoleId: string | null;
  isActive: boolean;
  assignedSubjectIds: string[];
  teacherProfile?: {
    employeeCode: string | null;
    designation: string | null;
    qualification: string | null;
    gender: string | null;
    dateOfBirth: string | Date | null;
    joiningDate: string | Date | null;
    phoneNumber: string | null;
    alternatePhone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    experienceYears: number | null;
    emergencyContact: string | null;
    emergencyPhone: string | null;
    bio: string | null;
  } | null;
};

function formatDateToInput(d?: string | Date | null): string {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) return "";
  return dateObj.toISOString().split("T")[0];
}

export function TeacherForm({
  mode,
  roles,
  subjects,
  initialData,
}: {
  mode: "create" | "edit";
  roles: RoleOption[];
  subjects: SubjectOption[];
  initialData?: TeacherInitialData;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("professional");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const profile = initialData?.teacherProfile;

  // Professional state
  const [employeeCode, setEmployeeCode] = useState(profile?.employeeCode || "");
  const [designation, setDesignation] = useState(profile?.designation || "");
  const [qualification, setQualification] = useState(profile?.qualification || "");
  const [experienceYears, setExperienceYears] = useState(profile?.experienceYears?.toString() || "0");
  const [joiningDate, setJoiningDate] = useState(formatDateToInput(profile?.joiningDate));
  const [schoolRoleId, setSchoolRoleId] = useState(initialData?.schoolRoleId || "NONE");
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(
    initialData?.assignedSubjectIds || []
  );
  const [subjectSearch, setSubjectSearch] = useState("");
  const [bio, setBio] = useState(profile?.bio || "");

  // Personal state
  const [name, setName] = useState(initialData?.name || "");
  const [gender, setGender] = useState(profile?.gender || "MALE");
  const [dateOfBirth, setDateOfBirth] = useState(formatDateToInput(profile?.dateOfBirth));
  const [avatarUrl, setAvatarUrl] = useState(initialData?.avatarUrl || "");

  // Contact state
  const [phoneNumber, setPhoneNumber] = useState(profile?.phoneNumber || "");
  const [alternatePhone, setAlternatePhone] = useState(profile?.alternatePhone || "");
  const [address, setAddress] = useState(profile?.address || "");
  const [city, setCity] = useState(profile?.city || "");
  const [state, setState] = useState(profile?.state || "Gujarat");
  const [pincode, setPincode] = useState(profile?.pincode || "");
  const [emergencyContact, setEmergencyContact] = useState(profile?.emergencyContact || "");
  const [emergencyPhone, setEmergencyPhone] = useState(profile?.emergencyPhone || "");

  // Account state
  const [email, setEmail] = useState(initialData?.email || "");
  const [password, setPassword] = useState("");
  const [isActive, setIsActive] = useState(initialData ? initialData.isActive : true);

  const generateRandomPassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#$";
    let pwd = "";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(pwd);
    setShowPassword(true);
    toast.success("Generated random strong password");
  };

  const toggleSubject = (subjectId: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  };

  const filteredSubjects = subjects.filter((s) =>
    `${s.name} ${s.className}`.toLowerCase().includes(subjectSearch.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Please enter the teacher's full name.");
      setActiveTab("personal");
      return;
    }

    if (!email.trim()) {
      toast.error("Please enter a valid email address.");
      setActiveTab("account");
      return;
    }

    if (mode === "create" && (!password || password.length < 6)) {
      toast.error("Password must be at least 6 characters.");
      setActiveTab("account");
      return;
    }

    setSubmitting(true);
    try {
      const exp = parseInt(experienceYears, 10);
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        schoolRoleId: schoolRoleId === "NONE" ? null : schoolRoleId,
        subjectIds: selectedSubjectIds,
        isActive,
        avatarUrl: avatarUrl.trim() || null,
        password: password.trim() || undefined,
        profile: {
          employeeCode: employeeCode.trim() || null,
          designation: designation.trim() || null,
          qualification: qualification.trim() || null,
          gender: gender || null,
          dateOfBirth: dateOfBirth || null,
          joiningDate: joiningDate || null,
          phoneNumber: phoneNumber.trim() || null,
          alternatePhone: alternatePhone.trim() || null,
          address: address.trim() || null,
          city: city.trim() || null,
          state: state.trim() || null,
          pincode: pincode.trim() || null,
          experienceYears: isNaN(exp) ? 0 : exp,
          emergencyContact: emergencyContact.trim() || null,
          emergencyPhone: emergencyPhone.trim() || null,
          bio: bio.trim() || null,
        },
      };

      if (mode === "create") {
        const res = await createTeacher(payload);
        if (res.success) {
          toast.success("Teacher added successfully!");
          router.push(`/dashboard/admin/teachers/${res.teacherId}`);
        } else {
          toast.error(res.error || "Failed to create teacher.");
        }
      } else {
        const res = await updateTeacher({
          teacherId: initialData!.id,
          ...payload,
        });
        if (res.success) {
          toast.success("Teacher details updated successfully!");
          router.push(`/dashboard/admin/teachers/${initialData!.id}`);
        } else {
          toast.error(res.error || "Failed to update teacher.");
        }
      }
    } catch {
      toast.error("An error occurred while saving teacher record.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4 border-b">
        <div className="flex items-center gap-3">
          <Link
            href={mode === "edit" ? `/dashboard/admin/teachers/${initialData?.id}` : "/dashboard/admin/teachers"}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {mode === "create" ? "Add New Faculty / Teacher" : `Edit Teacher: ${name || initialData?.name}`}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === "create"
                ? "Register a teacher, assign curriculum subjects, roles, and configure system credentials."
                : "Update employment information, assigned subjects, and contact credentials."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            type="button"
            onClick={() => router.push("/dashboard/admin/teachers")}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting} className="min-w-[130px]">
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {mode === "create" ? "Save Teacher" : "Save Changes"}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 h-auto p-1 bg-muted/60">
          <TabsTrigger value="professional" className="flex items-center gap-2 py-2.5">
            <Briefcase className="h-4 w-4" />
            <span>Professional & Role</span>
          </TabsTrigger>
          <TabsTrigger value="personal" className="flex items-center gap-2 py-2.5">
            <User className="h-4 w-4" />
            <span>Personal Details</span>
          </TabsTrigger>
          <TabsTrigger value="contact" className="flex items-center gap-2 py-2.5">
            <MapPin className="h-4 w-4" />
            <span>Contact & Address</span>
          </TabsTrigger>
          <TabsTrigger value="account" className="flex items-center gap-2 py-2.5">
            <ShieldCheck className="h-4 w-4" />
            <span>Account & Access</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PROFESSIONAL & ROLE */}
        <TabsContent value="professional" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-primary" />
                Employment & Departmental Information
              </CardTitle>
              <CardDescription>
                Designation, staff employee code, qualifications, and role assignment.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="employeeCode">Staff / Employee Code</Label>
                <Input
                  id="employeeCode"
                  placeholder="e.g. TCH-2026-042"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="designation">Designation / Title</Label>
                <Input
                  id="designation"
                  placeholder="e.g. Senior PGT Teacher, HOD Science"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="qualification">Educational Qualification</Label>
                <Input
                  id="qualification"
                  placeholder="e.g. M.Sc. Mathematics, B.Ed."
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="experienceYears">Experience (Years)</Label>
                <Input
                  id="experienceYears"
                  type="number"
                  min="0"
                  max="50"
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="joiningDate">Date of Joining</Label>
                <Input
                  id="joiningDate"
                  type="date"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="schoolRoleId">Custom Role & Permissions</Label>
                <Select value={schoolRoleId} onValueChange={(v) => { if (v) setSchoolRoleId(v); }}>
                  <SelectTrigger id="schoolRoleId">
                    <SelectValue placeholder="Standard Teacher" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Standard Teacher (Default)</SelectItem>
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="bio">Professional Bio & Notes</Label>
                <Textarea
                  id="bio"
                  placeholder="Brief summary of teacher's background, specialties, and responsibilities..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* Assigned Subjects Card */}
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    Assigned Teaching Subjects ({selectedSubjectIds.length} Selected)
                  </CardTitle>
                  <CardDescription>
                    Teachers can create question banks and author exam papers only for their assigned subjects.
                  </CardDescription>
                </div>
                <Input
                  placeholder="Filter subjects..."
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  className="sm:w-60 h-9"
                />
              </div>
            </CardHeader>
            <CardContent>
              {subjects.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No subjects created in curriculum yet.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 max-h-72 overflow-y-auto p-1">
                  {filteredSubjects.map((sub) => {
                    const isSelected = selectedSubjectIds.includes(sub.id);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => toggleSubject(sub.id)}
                        className={`flex items-center justify-between p-2.5 rounded-lg border text-left text-xs transition-all ${
                          isSelected
                            ? "border-primary bg-primary/10 text-primary font-medium"
                            : "hover:bg-muted/50 border-border text-foreground"
                        }`}
                      >
                        <div className="truncate pr-2">
                          <p className="font-semibold truncate">{sub.name}</p>
                          <p className="text-muted-foreground text-[11px]">{sub.className}</p>
                        </div>
                        {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: PERSONAL DETAILS */}
        <TabsContent value="personal" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Personal Information
              </CardTitle>
              <CardDescription>Full name and demographic information.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="name">
                  Full Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="e.g. Dr. Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="gender">Gender</Label>
                <Select value={gender} onValueChange={(v) => { if (v) setGender(v); }}>
                  <SelectTrigger id="gender">
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MALE">Male</SelectItem>
                    <SelectItem value="FEMALE">Female</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="avatarUrl">Profile Photo URL</Label>
                <Input
                  id="avatarUrl"
                  placeholder="https://..."
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: CONTACT & ADDRESS */}
        <TabsContent value="contact" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                Contact & Residential Details
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Mobile Phone Number</Label>
                <Input
                  id="phoneNumber"
                  placeholder="+91 98765 43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="alternatePhone">Alternate Phone Number</Label>
                <Input
                  id="alternatePhone"
                  placeholder="+91 98765 43210"
                  value={alternatePhone}
                  onChange={(e) => setAlternatePhone(e.target.value)}
                />
              </div>

              <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="address">Residential Address</Label>
                <Textarea
                  id="address"
                  placeholder="Street, locality, building..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  placeholder="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="state">State</Label>
                <Input
                  id="state"
                  placeholder="State"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="pincode">Pincode</Label>
                <Input
                  id="pincode"
                  placeholder="Postal Code"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="emergencyContact">Emergency Contact Person</Label>
                <Input
                  id="emergencyContact"
                  placeholder="Contact person name"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="emergencyPhone">Emergency Phone Number</Label>
                <Input
                  id="emergencyPhone"
                  placeholder="+91 98765 43210"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: ACCOUNT & ACCESS */}
        <TabsContent value="account" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Teacher Login Credentials
              </CardTitle>
              <CardDescription>
                Credentials used to log into the school management portal and question authoring studio.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 max-w-xl">
              <div className="space-y-2">
                <Label htmlFor="email">
                  Login Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="teacher@school.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">
                    {mode === "create" ? "Initial Password" : "New Password (Leave blank to keep existing)"}
                    {mode === "create" && <span className="text-destructive"> *</span>}
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-primary"
                    onClick={generateRandomPassword}
                  >
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                    Generate Strong Password
                  </Button>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={mode === "create" ? "Minimum 6 characters" : "••••••••"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4 bg-muted/30">
                <div className="space-y-0.5">
                  <Label htmlFor="isActive" className="text-base font-medium">
                    Account Status
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Active teachers can access their classes, author questions, and generate exams.
                  </p>
                </div>
                <Switch
                  id="isActive"
                  checked={isActive}
                  onCheckedChange={setIsActive}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </form>
  );
}
