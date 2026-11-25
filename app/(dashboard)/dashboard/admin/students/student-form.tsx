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
  HeartPulse,
  ShieldCheck,
  Eye,
  EyeOff,
  Sparkles,
  Loader2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createStudent, updateStudent } from "./actions";
import { Medium } from "@prisma/client";
import { PassportPhotoUploader } from "@/components/students/passport-photo-uploader";

export type ClassOption = {
  id: string;
  name: string;
};

export type StudentInitialData = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  classLevelId: string | null;
  isActive: boolean;
  studentProfile?: {
    admissionNumber: string | null;
    rollNumber: string | null;
    section: string | null;
    stream: string | null;
    medium: Medium | null;
    academicYear: string | null;
    admissionDate: string | Date | null;

    firstName: string | null;
    middleName: string | null;
    lastName: string | null;
    gender: string | null;
    dateOfBirth: string | Date | null;
    bloodGroup: string | null;
    category: string | null;
    religion: string | null;
    caste: string | null;
    motherTongue: string | null;
    nationalId: string | null;

    phoneNumber: string | null;
    alternatePhone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;

    fatherName: string | null;
    fatherPhone: string | null;
    fatherOccupation: string | null;
    fatherEmail: string | null;

    motherName: string | null;
    motherPhone: string | null;
    motherOccupation: string | null;
    motherEmail: string | null;

    guardianName: string | null;
    guardianPhone: string | null;
    guardianRelation: string | null;
    guardianOccupation: string | null;

    emergencyContact: string | null;
    emergencyPhone: string | null;
    emergencyRelation: string | null;

    medicalNotes: string | null;
    allergies: string | null;

    previousSchool: string | null;
    previousClass: string | null;
    transferCertNo: string | null;
  } | null;
};

function formatDateToInput(d?: string | Date | null): string {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) return "";
  return dateObj.toISOString().split("T")[0];
}

export function StudentForm({
  mode,
  classes,
  initialData,
}: {
  mode: "create" | "edit";
  classes: ClassOption[];
  initialData?: StudentInitialData;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("academic");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Form State
  const profile = initialData?.studentProfile;

  const [classLevelId, setClassLevelId] = useState(initialData?.classLevelId || (classes[0]?.id ?? ""));
  const [section, setSection] = useState(profile?.section || "A");
  const [rollNumber, setRollNumber] = useState(profile?.rollNumber || "");
  const [admissionNumber, setAdmissionNumber] = useState(profile?.admissionNumber || "");
  const [medium, setMedium] = useState<Medium | "">(profile?.medium || "ENGLISH");
  const [stream, setStream] = useState(profile?.stream || "");
  const [academicYear, setAcademicYear] = useState(profile?.academicYear || "2026-2027");
  const [admissionDate, setAdmissionDate] = useState(formatDateToInput(profile?.admissionDate));

  // Personal
  const [firstName, setFirstName] = useState(profile?.firstName || "");
  const [middleName, setMiddleName] = useState(profile?.middleName || "");
  const [lastName, setLastName] = useState(profile?.lastName || "");
  const [displayName, setDisplayName] = useState(initialData?.name || "");
  const [gender, setGender] = useState(profile?.gender || "MALE");
  const [dateOfBirth, setDateOfBirth] = useState(formatDateToInput(profile?.dateOfBirth));
  const [bloodGroup, setBloodGroup] = useState(profile?.bloodGroup || "");
  const [category, setCategory] = useState(profile?.category || "General");
  const [religion, setReligion] = useState(profile?.religion || "Hindu");
  const [caste, setCaste] = useState(profile?.caste || "");
  const [motherTongue, setMotherTongue] = useState(profile?.motherTongue || "Gujarati");
  const [nationalId, setNationalId] = useState(profile?.nationalId || "");
  const [avatarUrl, setAvatarUrl] = useState(initialData?.avatarUrl || "");

  // Parents
  const [fatherName, setFatherName] = useState(profile?.fatherName || "");
  const [fatherPhone, setFatherPhone] = useState(profile?.fatherPhone || "");
  const [fatherOccupation, setFatherOccupation] = useState(profile?.fatherOccupation || "");
  const [fatherEmail, setFatherEmail] = useState(profile?.fatherEmail || "");

  const [motherName, setMotherName] = useState(profile?.motherName || "");
  const [motherPhone, setMotherPhone] = useState(profile?.motherPhone || "");
  const [motherOccupation, setMotherOccupation] = useState(profile?.motherOccupation || "");
  const [motherEmail, setMotherEmail] = useState(profile?.motherEmail || "");

  const [guardianName, setGuardianName] = useState(profile?.guardianName || "");
  const [guardianPhone, setGuardianPhone] = useState(profile?.guardianPhone || "");
  const [guardianRelation, setGuardianRelation] = useState(profile?.guardianRelation || "");
  const [guardianOccupation, setGuardianOccupation] = useState(profile?.guardianOccupation || "");

  const [emergencyContact, setEmergencyContact] = useState(profile?.emergencyContact || "");
  const [emergencyPhone, setEmergencyPhone] = useState(profile?.emergencyPhone || "");
  const [emergencyRelation, setEmergencyRelation] = useState(profile?.emergencyRelation || "Parent");

  // Address
  const [address, setAddress] = useState(profile?.address || "");
  const [city, setCity] = useState(profile?.city || "");
  const [state, setState] = useState(profile?.state || "Gujarat");
  const [pincode, setPincode] = useState(profile?.pincode || "");
  const [phoneNumber, setPhoneNumber] = useState(profile?.phoneNumber || "");
  const [alternatePhone, setAlternatePhone] = useState(profile?.alternatePhone || "");

  // Medical & Previous School
  const [medicalNotes, setMedicalNotes] = useState(profile?.medicalNotes || "");
  const [allergies, setAllergies] = useState(profile?.allergies || "");
  const [previousSchool, setPreviousSchool] = useState(profile?.previousSchool || "");
  const [previousClass, setPreviousClass] = useState(profile?.previousClass || "");
  const [transferCertNo, setTransferCertNo] = useState(profile?.transferCertNo || "");

  // Account
  const [email, setEmail] = useState(initialData?.email || "");
  const [password, setPassword] = useState("");
  const [isActive, setIsActive] = useState(initialData ? initialData.isActive : true);

  // Auto-compose full name if user types first/last name
  const handleNamePartChange = (first: string, mid: string, last: string) => {
    const combined = [first, mid, last].filter(Boolean).join(" ");
    if (combined) {
      setDisplayName(combined);
    }
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalName = displayName.trim() || [firstName, middleName, lastName].filter(Boolean).join(" ").trim();
    if (!finalName) {
      toast.error("Please enter student name.");
      setActiveTab("personal");
      return;
    }

    if (!email.trim()) {
      toast.error("Please enter a valid student email address.");
      setActiveTab("account");
      return;
    }

    if (!classLevelId) {
      toast.error("Please assign a class.");
      setActiveTab("academic");
      return;
    }

    if (mode === "create" && (!password || password.length < 6)) {
      toast.error("Password must be at least 6 characters.");
      setActiveTab("account");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: finalName,
        email: email.trim().toLowerCase(),
        classLevelId,
        isActive,
        avatarUrl: avatarUrl.trim() || null,
        password: password.trim() || undefined,
        profile: {
          admissionNumber: admissionNumber.trim() || null,
          rollNumber: rollNumber.trim() || null,
          section: section.trim() || null,
          stream: stream.trim() || null,
          medium: medium || null,
          academicYear: academicYear.trim() || null,
          admissionDate: admissionDate || null,

          firstName: firstName.trim() || null,
          middleName: middleName.trim() || null,
          lastName: lastName.trim() || null,
          gender: gender || null,
          dateOfBirth: dateOfBirth || null,
          bloodGroup: bloodGroup.trim() || null,
          category: category.trim() || null,
          religion: religion.trim() || null,
          caste: caste.trim() || null,
          motherTongue: motherTongue.trim() || null,
          nationalId: nationalId.trim() || null,

          phoneNumber: phoneNumber.trim() || null,
          alternatePhone: alternatePhone.trim() || null,
          address: address.trim() || null,
          city: city.trim() || null,
          state: state.trim() || null,
          pincode: pincode.trim() || null,

          fatherName: fatherName.trim() || null,
          fatherPhone: fatherPhone.trim() || null,
          fatherOccupation: fatherOccupation.trim() || null,
          fatherEmail: fatherEmail.trim() || null,

          motherName: motherName.trim() || null,
          motherPhone: motherPhone.trim() || null,
          motherOccupation: motherOccupation.trim() || null,
          motherEmail: motherEmail.trim() || null,

          guardianName: guardianName.trim() || null,
          guardianPhone: guardianPhone.trim() || null,
          guardianRelation: guardianRelation.trim() || null,
          guardianOccupation: guardianOccupation.trim() || null,

          emergencyContact: emergencyContact.trim() || null,
          emergencyPhone: emergencyPhone.trim() || null,
          emergencyRelation: emergencyRelation.trim() || null,

          medicalNotes: medicalNotes.trim() || null,
          allergies: allergies.trim() || null,

          previousSchool: previousSchool.trim() || null,
          previousClass: previousClass.trim() || null,
          transferCertNo: transferCertNo.trim() || null,
        },
      };

      if (mode === "create") {
        const res = await createStudent(payload);
        if (res.success) {
          toast.success("Student enrolled successfully!");
          router.push(`/dashboard/admin/students/${res.studentId}`);
        } else {
          toast.error(res.error || "Failed to create student.");
        }
      } else {
        const res = await updateStudent({
          studentId: initialData!.id,
          ...payload,
        });
        if (res.success) {
          toast.success("Student details updated successfully!");
          router.push(`/dashboard/admin/students/${initialData!.id}`);
        } else {
          toast.error(res.error || "Failed to update student.");
        }
      }
    } catch {
      toast.error("Something went wrong while saving student.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Header / Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4 border-b">
        <div className="flex items-center gap-3">
          <Link
            href={mode === "edit" ? `/dashboard/admin/students/${initialData?.id}` : "/dashboard/admin/students"}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {mode === "create" ? "Student Admission / New Registration" : `Edit Student: ${displayName || initialData?.name}`}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === "create"
                ? "Complete student profile, academic enrollment, parent information, and login credentials."
                : "Update student details, academic records, contact info, and security settings."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            type="button"
            onClick={() => router.push("/dashboard/admin/students")}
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
                {mode === "create" ? "Enroll Student" : "Save Changes"}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-2 md:grid-cols-6 h-auto p-1 bg-muted/60">
          <TabsTrigger value="academic" className="flex items-center gap-2 py-2.5">
            <GraduationCap className="h-4 w-4" />
            <span>Academic</span>
          </TabsTrigger>
          <TabsTrigger value="personal" className="flex items-center gap-2 py-2.5">
            <User className="h-4 w-4" />
            <span>Personal</span>
          </TabsTrigger>
          <TabsTrigger value="parents" className="flex items-center gap-2 py-2.5">
            <Users className="h-4 w-4" />
            <span>Parents</span>
          </TabsTrigger>
          <TabsTrigger value="address" className="flex items-center gap-2 py-2.5">
            <MapPin className="h-4 w-4" />
            <span>Contact</span>
          </TabsTrigger>
          <TabsTrigger value="medical" className="flex items-center gap-2 py-2.5">
            <HeartPulse className="h-4 w-4" />
            <span>Medical</span>
          </TabsTrigger>
          <TabsTrigger value="account" className="flex items-center gap-2 py-2.5">
            <ShieldCheck className="h-4 w-4" />
            <span>Account</span>
          </TabsTrigger>
        </TabsList>

        {/* ============================================================ */}
        {/* TAB 1: ACADEMIC & ENROLLMENT */}
        {/* ============================================================ */}
        <TabsContent value="academic" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                Academic Enrollment Information
              </CardTitle>
              <CardDescription>
                Assign class, section, roll number, and registration credentials for school records.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="classLevelId">
                  Class / Grade <span className="text-destructive">*</span>
                </Label>
                <Select value={classLevelId} onValueChange={(v) => { if (v) setClassLevelId(v); }}>
                  <SelectTrigger id="classLevelId">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id}>
                        {cls.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="section">Section</Label>
                <Input
                  id="section"
                  placeholder="e.g. A, B, C"
                  value={section}
                  onChange={(e) => setSection(e.target.value.toUpperCase())}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="rollNumber">Roll Number</Label>
                <Input
                  id="rollNumber"
                  placeholder="e.g. 101"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="admissionNumber">Admission / GR Number</Label>
                <Input
                  id="admissionNumber"
                  placeholder="e.g. GR-2026-084"
                  value={admissionNumber}
                  onChange={(e) => setAdmissionNumber(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="medium">Medium of Instruction</Label>
                <Select value={medium} onValueChange={(v) => { if (v) setMedium(v as Medium); }}>
                  <SelectTrigger id="medium">
                    <SelectValue placeholder="Select medium" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ENGLISH">English Medium</SelectItem>
                    <SelectItem value="GUJARATI">Gujarati Medium</SelectItem>
                    <SelectItem value="HINDI">Hindi Medium</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stream">Stream (Higher Secondary)</Label>
                <Select value={stream} onValueChange={(v) => { if (v) setStream(v); }}>
                  <SelectTrigger id="stream">
                    <SelectValue placeholder="Select stream (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="General">General / Standard</SelectItem>
                    <SelectItem value="Science">Science (PCM/PCB)</SelectItem>
                    <SelectItem value="Commerce">Commerce</SelectItem>
                    <SelectItem value="Arts">Arts / Humanities</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="academicYear">Academic Year</Label>
                <Input
                  id="academicYear"
                  placeholder="e.g. 2026-2027"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="admissionDate">Admission Date</Label>
                <Input
                  id="admissionDate"
                  type="date"
                  value={admissionDate}
                  onChange={(e) => setAdmissionDate(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================ */}
        {/* TAB 2: PERSONAL DETAILS */}
        {/* ============================================================ */}
        <TabsContent value="personal" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Personal Information
              </CardTitle>
              <CardDescription>
                Full demographic and legal identity details for student registry.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    handleNamePartChange(e.target.value, middleName, lastName);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="middleName">Middle Name (Father Name)</Label>
                <Input
                  id="middleName"
                  placeholder="Middle name"
                  value={middleName}
                  onChange={(e) => {
                    setMiddleName(e.target.value);
                    handleNamePartChange(firstName, e.target.value, lastName);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name (Surname)</Label>
                <Input
                  id="lastName"
                  placeholder="Last name / Surname"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    handleNamePartChange(firstName, middleName, e.target.value);
                  }}
                />
              </div>

              <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="displayName">
                  Full Display Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="displayName"
                  placeholder="e.g. Aarav Rajeshbhai Patel"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  This full name appears on report cards, exam question sheets, and certificates.
                </p>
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

              <div className="space-y-2">
                <Label htmlFor="bloodGroup">Blood Group</Label>
                <Select value={bloodGroup} onValueChange={(v) => { if (v) setBloodGroup(v); }}>
                  <SelectTrigger id="bloodGroup">
                    <SelectValue placeholder="Select blood group" />
                  </SelectTrigger>
                  <SelectContent>
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                      <SelectItem key={bg} value={bg}>
                        {bg}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Category / Quota</Label>
                <Select value={category} onValueChange={(v) => { if (v) setCategory(v); }}>
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {["General", "OBC", "SEBC", "SC", "ST", "EWS"].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="religion">Religion</Label>
                <Input
                  id="religion"
                  placeholder="e.g. Hindu, Muslim, Jain, Sikh"
                  value={religion}
                  onChange={(e) => setReligion(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="caste">Caste / Sub-caste</Label>
                <Input
                  id="caste"
                  placeholder="e.g. Patel, Brahmin, etc."
                  value={caste}
                  onChange={(e) => setCaste(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="motherTongue">Mother Tongue</Label>
                <Input
                  id="motherTongue"
                  placeholder="e.g. Gujarati, Hindi, English"
                  value={motherTongue}
                  onChange={(e) => setMotherTongue(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nationalId">Aadhaar / National ID Number</Label>
                <Input
                  id="nationalId"
                  placeholder="12-digit Aadhaar number"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                />
              </div>

              <div className="space-y-2 sm:col-span-2 lg:col-span-3 border-t border-border/70 pt-5 mt-2">
                <PassportPhotoUploader
                  value={avatarUrl}
                  onChange={setAvatarUrl}
                  disabled={submitting}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================ */}
        {/* TAB 3: PARENTS & GUARDIANS */}
        {/* ============================================================ */}
        <TabsContent value="parents" className="space-y-6">
          {/* Father Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Father&apos;s Information
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="fatherName">Father Name</Label>
                <Input
                  id="fatherName"
                  placeholder="Father's full name"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fatherPhone">Mobile Phone</Label>
                <Input
                  id="fatherPhone"
                  placeholder="+91 98765 43210"
                  value={fatherPhone}
                  onChange={(e) => setFatherPhone(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fatherOccupation">Occupation</Label>
                <Input
                  id="fatherOccupation"
                  placeholder="e.g. Business, Doctor, Teacher"
                  value={fatherOccupation}
                  onChange={(e) => setFatherOccupation(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fatherEmail">Email Address</Label>
                <Input
                  id="fatherEmail"
                  type="email"
                  placeholder="father@example.com"
                  value={fatherEmail}
                  onChange={(e) => setFatherEmail(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Mother Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Mother&apos;s Information
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="motherName">Mother Name</Label>
                <Input
                  id="motherName"
                  placeholder="Mother's full name"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="motherPhone">Mobile Phone</Label>
                <Input
                  id="motherPhone"
                  placeholder="+91 98765 43210"
                  value={motherPhone}
                  onChange={(e) => setMotherPhone(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="motherOccupation">Occupation</Label>
                <Input
                  id="motherOccupation"
                  placeholder="e.g. Homemaker, Engineer"
                  value={motherOccupation}
                  onChange={(e) => setMotherOccupation(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="motherEmail">Email Address</Label>
                <Input
                  id="motherEmail"
                  type="email"
                  placeholder="mother@example.com"
                  value={motherEmail}
                  onChange={(e) => setMotherEmail(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Emergency & Guardian */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Emergency Contact & Local Guardian
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
              <div className="space-y-2">
                <Label htmlFor="emergencyRelation">Relationship</Label>
                <Input
                  id="emergencyRelation"
                  placeholder="e.g. Father, Mother, Uncle"
                  value={emergencyRelation}
                  onChange={(e) => setEmergencyRelation(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianName">Local Guardian Name (Optional)</Label>
                <Input
                  id="guardianName"
                  placeholder="Guardian's name"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianPhone">Guardian Phone</Label>
                <Input
                  id="guardianPhone"
                  placeholder="+91 98765 43210"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianRelation">Guardian Relationship</Label>
                <Input
                  id="guardianRelation"
                  placeholder="e.g. Uncle, Grandparent"
                  value={guardianRelation}
                  onChange={(e) => setGuardianRelation(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================ */}
        {/* TAB 4: CONTACT & ADDRESS */}
        {/* ============================================================ */}
        <TabsContent value="address" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                Residential Address & Contact Information
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="address">Street Address / House No.</Label>
                <Textarea
                  id="address"
                  placeholder="Flat/House no., building name, street, landmark..."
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
                <Label htmlFor="pincode">Pincode / Postal Code</Label>
                <Input
                  id="pincode"
                  placeholder="e.g. 380001"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Student Mobile Phone</Label>
                <Input
                  id="phoneNumber"
                  placeholder="+91 98765 43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="alternatePhone">Alternate Contact Phone</Label>
                <Input
                  id="alternatePhone"
                  placeholder="+91 98765 43210"
                  value={alternatePhone}
                  onChange={(e) => setAlternatePhone(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================ */}
        {/* TAB 5: MEDICAL & PREVIOUS SCHOOL */}
        {/* ============================================================ */}
        <TabsContent value="medical" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <HeartPulse className="h-4 w-4 text-primary" />
                Health & Medical Record
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="allergies">Known Allergies / Diet Restrictions</Label>
                <Input
                  id="allergies"
                  placeholder="e.g. Peanuts, Dust, Penicillin, None"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="medicalNotes">Medical Notes / Special Needs</Label>
                <Textarea
                  id="medicalNotes"
                  placeholder="Any physical disability, chronic conditions, vision/hearing aids, or care instructions..."
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary" />
                Previous Schooling & Transfer Certificate
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="previousSchool">Previous School Name</Label>
                <Input
                  id="previousSchool"
                  placeholder="School name"
                  value={previousSchool}
                  onChange={(e) => setPreviousSchool(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="previousClass">Last Class Passed</Label>
                <Input
                  id="previousClass"
                  placeholder="e.g. Class 9"
                  value={previousClass}
                  onChange={(e) => setPreviousClass(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="transferCertNo">Transfer Certificate (TC) Number</Label>
                <Input
                  id="transferCertNo"
                  placeholder="TC / LC number"
                  value={transferCertNo}
                  onChange={(e) => setTransferCertNo(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================ */}
        {/* TAB 6: ACCOUNT & CREDENTIALS */}
        {/* ============================================================ */}
        <TabsContent value="account" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Portal Login & Security
              </CardTitle>
              <CardDescription>
                Credentials used by the student to log in to the web and mobile exam application.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 max-w-xl">
              <div className="space-y-2">
                <Label htmlFor="email">
                  Student Login Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="student@school.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  The student will use this email address to log in to the portal and take online exams.
                </p>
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
                    Active students can log in, take assignments, and view results. Inactive accounts are blocked.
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
