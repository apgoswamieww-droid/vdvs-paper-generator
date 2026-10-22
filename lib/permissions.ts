// ============================================================
//  Role-Based Access Control (RBAC) & Permissions Engine
// ============================================================

import type { UserRole } from "@prisma/client";

export const ALL_PERMISSIONS = [
  // ── Papers ──
  "papers:view",
  "papers:create",
  "papers:edit",
  "papers:delete",
  "papers:publish",
  "papers:export",
  "papers:assign",

  // ── Question Bank ──
  "questions:view",
  "questions:create",
  "questions:edit",
  "questions:delete",
  "questions:import",
  "questions:review",
  "questions:assign_reviewer",

  // ── Curriculum / Taxonomy ──
  "curriculum:view",
  "curriculum:manage",

  // ── Users & Staff ──
  "users:view",
  "users:manage",
  "users:assign_subjects",
  "students:manage",

  // ── Grading & Submissions ──
  "grading:view",
  "grading:grade",
  "grading:publish_results",

  // ── Settings & Roles ──
  "settings:view",
  "settings:edit",
  "header:manage",
  "roles:manage",
] as const;

export type PermissionCode = (typeof ALL_PERMISSIONS)[number];

export type PermissionItem = {
  code: PermissionCode;
  label: string;
  labelGu: string;
  description: string;
};

export type PermissionCategory = {
  id: string;
  label: string;
  labelGu: string;
  permissions: PermissionItem[];
};

export const PERMISSION_CATEGORIES: PermissionCategory[] = [
  {
    id: "papers",
    label: "Papers Management",
    labelGu: "પ્રશ્નપત્ર મેનેજમેન્ટ",
    permissions: [
      {
        code: "papers:view",
        label: "View Papers",
        labelGu: "પેપર્સ જુઓ",
        description: "View paper list and exam paper details.",
      },
      {
        code: "papers:create",
        label: "Create Papers",
        labelGu: "નવા પેપર્સ બનાવો",
        description: "Generate new exam papers (Manual or Blueprint).",
      },
      {
        code: "papers:edit",
        label: "Edit Papers",
        labelGu: "પેપર્સ એડિટ કરો",
        description: "Modify questions, sections, marks, and instructions.",
      },
      {
        code: "papers:delete",
        label: "Delete Papers",
        labelGu: "પેપર્સ ડિલીટ કરો",
        description: "Delete draft or archived papers.",
      },
      {
        code: "papers:publish",
        label: "Publish / Lock Papers",
        labelGu: "પેપર્સ પબ્લિશ / લોક કરો",
        description: "Finalize paper and mark ready for distribution.",
      },
      {
        code: "papers:export",
        label: "Export PDF & Word",
        labelGu: "PDF અને Word ડાઉનલોડ",
        description: "Download papers in PDF and editable DOCX formats.",
      },
      {
        code: "papers:assign",
        label: "Assign to Classes",
        labelGu: "વર્ગોને ફાળવો",
        description: "Assign papers as online exams or homework.",
      },
    ],
  },
  {
    id: "questions",
    label: "Question Bank",
    labelGu: "પ્રશ્ન બેંક",
    permissions: [
      {
        code: "questions:view",
        label: "View Question Bank",
        labelGu: "પ્રશ્ન બેંક જુઓ",
        description: "Browse existing approved and pending questions.",
      },
      {
        code: "questions:create",
        label: "Create Questions",
        labelGu: "નવા પ્રશ્નો ઉમેરો",
        description: "Add questions individually via the question form.",
      },
      {
        code: "questions:edit",
        label: "Edit Questions",
        labelGu: "પ્રશ્નો એડિટ કરો",
        description: "Update question text, options, answers, and solutions.",
      },
      {
        code: "questions:delete",
        label: "Delete Questions",
        labelGu: "પ્રશ્નો ડિલીટ કરો",
        description: "Remove questions from the school question bank.",
      },
      {
        code: "questions:import",
        label: "Bulk Import Questions",
        labelGu: "બલ્ક ઇમ્પોર્ટ",
        description: "Upload questions in bulk via Word table templates.",
      },
      {
        code: "questions:review",
        label: "Review & Approve Questions",
        labelGu: "પ્રશ્નો રિવ્યૂ અને મંજૂર કરો",
        description: "Approve or reject questions awaiting review.",
      },
      {
        code: "questions:assign_reviewer",
        label: "Assign Reviewers",
        labelGu: "રિવ્યૂઅર શિક્ષક ફાળવો",
        description: "Assign pending questions to specific teachers for review.",
      },
    ],
  },
  {
    id: "curriculum",
    label: "Curriculum / Taxonomy",
    labelGu: "અભ્યાસક્રમ (ધોરણ/વિષય)",
    permissions: [
      {
        code: "curriculum:view",
        label: "View Curriculum",
        labelGu: "અભ્યાસક્રમ જુઓ",
        description: "Browse standards, subjects, chapters, and topics.",
      },
      {
        code: "curriculum:manage",
        label: "Manage Curriculum",
        labelGu: "અભ્યાસક્રમ મેનેજ કરો",
        description: "Add, edit, or delete classes, subjects, chapters, and topics.",
      },
    ],
  },
  {
    id: "users",
    label: "Users & Staff",
    labelGu: "સ્ટાફ અને વિદ્યાર્થીઓ",
    permissions: [
      {
        code: "users:view",
        label: "View Users",
        labelGu: "વપરાશકર્તાઓ જુઓ",
        description: "View lists of teachers, staff, and students.",
      },
      {
        code: "users:manage",
        label: "Manage Staff",
        labelGu: "સ્ટાફ મેનેજમેન્ટ",
        description: "Create, edit, activate, or deactivate teacher and staff accounts.",
      },
      {
        code: "users:assign_subjects",
        label: "Assign Subjects",
        labelGu: "વિષય ફાળવણી",
        description: "Assign specific teaching subjects to teachers.",
      },
      {
        code: "students:manage",
        label: "Manage Students",
        labelGu: "વિદ્યાર્થી મેનેજમેન્ટ",
        description: "Add, edit, or bulk import student accounts.",
      },
    ],
  },
  {
    id: "grading",
    label: "Grading & Submissions",
    labelGu: "મૂલ્યાંકન અને પરિણામ",
    permissions: [
      {
        code: "grading:view",
        label: "View Submissions",
        labelGu: "જમા થયેલ પેપર્સ જુઓ",
        description: "View student exam submissions and answer sheets.",
      },
      {
        code: "grading:grade",
        label: "Grade Answers",
        labelGu: "માર્ક્સ અને ફીડબેક આપો",
        description: "Evaluate answers and assign marks.",
      },
      {
        code: "grading:publish_results",
        label: "Publish Results",
        labelGu: "પરિણામ જાહેર કરો",
        description: "Release final scores and solutions to students.",
      },
    ],
  },
  {
    id: "settings",
    label: "School Settings & Roles",
    labelGu: "સ્કૂલ સેટિંગ્સ અને રોલ્સ",
    permissions: [
      {
        code: "settings:view",
        label: "View Settings",
        labelGu: "સેટિંગ્સ જુઓ",
        description: "View school profile, watermark, and configurations.",
      },
      {
        code: "settings:edit",
        label: "Edit School Profile",
        labelGu: "સ્કૂલ પ્રોફાઇલ બદલો",
        description: "Edit logo, school board, academic year, and defaults.",
      },
      {
        code: "header:manage",
        label: "Paper Header Design",
        labelGu: "પેપર હેડર ડિઝાઇન",
        description: "Create and customize exam paper header templates.",
      },
      {
        code: "roles:manage",
        label: "Manage Roles & Permissions",
        labelGu: "રોલ્સ અને પરમિશન્સ મેનેજ કરો",
        description: "Create, customize, and assign custom staff roles.",
      },
    ],
  },
];

// ── Default Base Role Permissions (Used as fallback when schoolRoleId is null) ──

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionCode[]> = {
  SUPER_ADMIN: [...ALL_PERMISSIONS],
  SCHOOL_ADMIN: [...ALL_PERMISSIONS],
  TEACHER: [
    "papers:view",
    "papers:create",
    "papers:edit",
    "papers:export",
    "papers:assign",
    "questions:view",
    "questions:create",
    "questions:edit",
    "questions:import",
    "curriculum:view",
    "grading:view",
    "grading:grade",
  ],
  STUDENT: ["curriculum:view"],
};

// ── Role Presets for quick creation in the School Admin UI ──

export type RolePreset = {
  name: string;
  slug: string;
  description: string;
  permissions: PermissionCode[];
};

export const ROLE_PRESETS: RolePreset[] = [
  {
    name: "Exam In-Charge",
    slug: "exam-incharge",
    description: "Full control over paper creation, review, and exam scheduling.",
    permissions: [
      "papers:view",
      "papers:create",
      "papers:edit",
      "papers:delete",
      "papers:publish",
      "papers:export",
      "papers:assign",
      "questions:view",
      "questions:create",
      "questions:edit",
      "questions:import",
      "questions:review",
      "questions:assign_reviewer",
      "curriculum:view",
      "header:manage",
    ],
  },
  {
    name: "Head of Department (HOD)",
    slug: "hod",
    description: "Subject lead responsible for curriculum, paper review, and question moderation.",
    permissions: [
      "papers:view",
      "papers:create",
      "papers:edit",
      "papers:publish",
      "papers:export",
      "papers:assign",
      "questions:view",
      "questions:create",
      "questions:edit",
      "questions:import",
      "questions:review",
      "questions:assign_reviewer",
      "curriculum:view",
      "curriculum:manage",
      "grading:view",
      "grading:grade",
      "grading:publish_results",
    ],
  },
  {
    name: "Paper Setter",
    slug: "paper-setter",
    description: "Drafts new exam papers and questions without final publishing rights.",
    permissions: [
      "papers:view",
      "papers:create",
      "papers:edit",
      "papers:export",
      "questions:view",
      "questions:create",
      "questions:import",
      "curriculum:view",
    ],
  },
  {
    name: "Question Reviewer",
    slug: "question-reviewer",
    description: "Reviews questions authored by other teachers and clears them for paper use.",
    permissions: [
      "questions:view",
      "questions:review",
      "curriculum:view",
    ],
  },
  {
    name: "Data Entry Operator",
    slug: "data-entry",
    description: "Types questions and bulk-imports Word templates into the question bank.",
    permissions: [
      "questions:view",
      "questions:create",
      "questions:import",
      "curriculum:view",
    ],
  },
];

// ── Guard Helper ──

export function hasPermission(
  user: {
    role: UserRole;
    permissions?: string[] | null;
  } | null | undefined,
  requiredPermission: PermissionCode
): boolean {
  if (!user) return false;

  // Super Admins and School Admins inherently have all privileges
  if (user.role === "SUPER_ADMIN" || user.role === "SCHOOL_ADMIN") {
    return true;
  }

  // If the user has a custom role with permissions assigned
  if (user.permissions && Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions.includes(requiredPermission);
  }

  // Otherwise fallback to default permissions for the base UserRole
  const fallbackList = DEFAULT_ROLE_PERMISSIONS[user.role];
  return fallbackList ? fallbackList.includes(requiredPermission) : false;
}
