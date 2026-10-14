// ============================================================
//  SaaS Plan, Module Entitlement & White-Labeling System
// ============================================================

import type { PlanTier } from "@prisma/client";

export type ModuleId =
  | "ai_generator"
  | "blueprint_mode"
  | "ocr_tool"
  | "gujarati_keyboard"
  | "latex_editor"
  | "bulk_import"
  | "blooms_taxonomy"
  | "custom_header"
  | "custom_watermark"
  | "exam_assignments"
  | "student_portal"
  | "advanced_reports"
  | "whitelabeling"
  | "priority_support";

export type ModuleMeta = {
  id: ModuleId;
  name: string;
  description: string;
  category: "core" | "authoring" | "delivery" | "enterprise";
  minTier: PlanTier;
};

export const AVAILABLE_MODULES: Record<ModuleId, ModuleMeta> = {
  latex_editor: {
    id: "latex_editor",
    name: "KaTeX Math Formula Editor",
    description: "Write and render live LaTeX equations, formulas and matrices in papers.",
    category: "core",
    minTier: "FREE",
  },
  gujarati_keyboard: {
    id: "gujarati_keyboard",
    name: "Gujarati Transliteration & Keyboard",
    description: "Type Gujarati directly with virtual keyboard and phonetic transliteration.",
    category: "core",
    minTier: "FREE",
  },
  blooms_taxonomy: {
    id: "blooms_taxonomy",
    name: "Bloom's Cognitive Taxonomy",
    description: "Tag questions with Remember, Understand, Apply, Analyze, Evaluate, Create.",
    category: "core",
    minTier: "FREE",
  },
  ocr_tool: {
    id: "ocr_tool",
    name: "OCR Image-to-Question Tool",
    description: "Upload textbook screenshots and photo snippets to extract text & math automatically.",
    category: "authoring",
    minTier: "STARTER",
  },
  blueprint_mode: {
    id: "blueprint_mode",
    name: "Blueprint Auto-Generation Mode",
    description: "Define sectional rules, chapter weightage, and difficulty splits for automatic generation.",
    category: "authoring",
    minTier: "STARTER",
  },
  bulk_import: {
    id: "bulk_import",
    name: "Bulk Question & Student Import",
    description: "Import hundreds of questions and student rosters via CSV / Excel spreadsheets.",
    category: "authoring",
    minTier: "STARTER",
  },
  custom_watermark: {
    id: "custom_watermark",
    name: "Custom Exam Watermark",
    description: "Apply custom diagonal school watermarks on printed exam PDF papers.",
    category: "authoring",
    minTier: "STARTER",
  },
  ai_generator: {
    id: "ai_generator",
    name: "AI Question Generator",
    description: "Generate syllabus-aligned questions using Google Gemini AI with teacher review queue.",
    category: "authoring",
    minTier: "STARTER",
  },
  custom_header: {
    id: "custom_header",
    name: "Paper Header Canvas Designer",
    description: "Visual drag-and-drop builder for custom school header layouts, logos and exam meta.",
    category: "delivery",
    minTier: "PRO",
  },
  exam_assignments: {
    id: "exam_assignments",
    name: "Online Timed Exams & Homework",
    description: "Assign papers to classes with auto-closing countdown timers and deadline control.",
    category: "delivery",
    minTier: "PRO",
  },
  student_portal: {
    id: "student_portal",
    name: "Student Exam Portal & Results",
    description: "Students take exams online with auto-scoring for MCQs and digital answer sheets.",
    category: "delivery",
    minTier: "PRO",
  },
  advanced_reports: {
    id: "advanced_reports",
    name: "Advanced Analytics & Reports",
    description: "School-wise questions, student performance, teacher productivity and Excel/PDF export.",
    category: "delivery",
    minTier: "PRO",
  },
  whitelabeling: {
    id: "whitelabeling",
    name: "Full White-Labeling & Custom Domain",
    description: "Custom branding colors, portal title, login page design, and custom domain mapping.",
    category: "enterprise",
    minTier: "ENTERPRISE",
  },
  priority_support: {
    id: "priority_support",
    name: "Dedicated SLA & 24/7 Support",
    description: "Direct priority technical support, SLA guarantees and migration assistance.",
    category: "enterprise",
    minTier: "ENTERPRISE",
  },
};

export type PlanLimits = {
  maxTeachers: number; // -1 = Unlimited
  maxStudents: number;
  maxPapersPerMonth: number;
  maxQuestions: number;
  maxAiGenerationsPerMonth: number;
  storageLimitMb: number;
};

export type PlanDefinition = {
  tier: PlanTier;
  name: string;
  badge: string;
  priceMonthly: number;
  priceAnnual: number;
  description: string;
  limits: PlanLimits;
  includedModules: ModuleId[];
  isPopular?: boolean;
};

export const DEFAULT_PLANS: Record<PlanTier, PlanDefinition> = {
  FREE: {
    tier: "FREE",
    name: "Free Trial",
    badge: "Trial",
    priceMonthly: 0,
    priceAnnual: 0,
    description: "Basic paper generation for single teachers and small trial setups.",
    limits: {
      maxTeachers: 3,
      maxStudents: 50,
      maxPapersPerMonth: 15,
      maxQuestions: 200,
      maxAiGenerationsPerMonth: 0,
      storageLimitMb: 150,
    },
    includedModules: ["latex_editor", "gujarati_keyboard", "blooms_taxonomy"],
  },
  STARTER: {
    tier: "STARTER",
    name: "Starter School",
    badge: "Popular",
    priceMonthly: 49,
    priceAnnual: 490,
    description: "Ideal for primary & middle schools looking for smart digital paper generation.",
    isPopular: true,
    limits: {
      maxTeachers: 15,
      maxStudents: 350,
      maxPapersPerMonth: 75,
      maxQuestions: 2000,
      maxAiGenerationsPerMonth: 50,
      storageLimitMb: 1500,
    },
    includedModules: [
      "latex_editor",
      "gujarati_keyboard",
      "blooms_taxonomy",
      "ocr_tool",
      "blueprint_mode",
      "bulk_import",
      "custom_watermark",
      "ai_generator",
    ],
  },
  PRO: {
    tier: "PRO",
    name: "Pro Campus",
    badge: "Recommended",
    priceMonthly: 129,
    priceAnnual: 1290,
    description: "Comprehensive suite for high schools and educational institutions.",
    limits: {
      maxTeachers: 60,
      maxStudents: 2000,
      maxPapersPerMonth: 400,
      maxQuestions: 15000,
      maxAiGenerationsPerMonth: 300,
      storageLimitMb: 10000,
    },
    includedModules: [
      "latex_editor",
      "gujarati_keyboard",
      "blooms_taxonomy",
      "ocr_tool",
      "blueprint_mode",
      "bulk_import",
      "custom_watermark",
      "ai_generator",
      "custom_header",
      "exam_assignments",
      "student_portal",
      "advanced_reports",
    ],
  },
  ENTERPRISE: {
    tier: "ENTERPRISE",
    name: "Enterprise District",
    badge: "Unlimited",
    priceMonthly: 299,
    priceAnnual: 2990,
    description: "Complete autonomy, unlimited capacity, white-labeling and dedicated infrastructure.",
    limits: {
      maxTeachers: -1, // Unlimited
      maxStudents: -1,
      maxPapersPerMonth: -1,
      maxQuestions: -1,
      maxAiGenerationsPerMonth: 1200,
      storageLimitMb: 50000,
    },
    includedModules: [
      "latex_editor",
      "gujarati_keyboard",
      "blooms_taxonomy",
      "ocr_tool",
      "blueprint_mode",
      "bulk_import",
      "custom_watermark",
      "ai_generator",
      "custom_header",
      "exam_assignments",
      "student_portal",
      "advanced_reports",
      "whitelabeling",
      "priority_support",
    ],
  },
};

// ============================================================
//  School Plan Overrides & White-Labeling Config Types
// ============================================================

export type SchoolPlanConfig = {
  customLimits?: Partial<PlanLimits>;
  moduleOverrides?: Partial<Record<ModuleId, boolean>>; // Explicitly enable or disable specific modules
  customExpiryDate?: string | null; // ISO string
  billingCycle?: "MONTHLY" | "ANNUAL" | "LIFETIME";
  customNotes?: string;
  isCustomPlan?: boolean;
};

export type SchoolWhiteLabelConfig = {
  enabled: boolean;
  brandName?: string; // Custom platform / portal name
  customDomain?: string; // e.g. exam.dps.edu
  primaryColor?: string; // Hex e.g. #02015c or #1e3a8a
  secondaryColor?: string; // Hex e.g. #edc602 or #10b981
  headerBgColor?: string;
  logoUrl?: string; // Light mode custom logo
  darkLogoUrl?: string; // Dark mode custom logo
  faviconUrl?: string;
  loginTitle?: string;
  loginSubtitle?: string;
  loginBannerUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  footerText?: string;
  hidePlatformBranding: boolean;
};

// ============================================================
//  Helper Functions
// ============================================================

export function getPlanDefinition(tier: PlanTier): PlanDefinition {
  return DEFAULT_PLANS[tier] ?? DEFAULT_PLANS.FREE;
}

export function parseSchoolPlanConfig(raw: unknown): SchoolPlanConfig {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  return {
    customLimits: typeof obj.customLimits === "object" && obj.customLimits ? (obj.customLimits as Partial<PlanLimits>) : {},
    moduleOverrides: typeof obj.moduleOverrides === "object" && obj.moduleOverrides ? (obj.moduleOverrides as Partial<Record<ModuleId, boolean>>) : {},
    customExpiryDate: typeof obj.customExpiryDate === "string" ? obj.customExpiryDate : null,
    billingCycle: typeof obj.billingCycle === "string" ? (obj.billingCycle as "MONTHLY" | "ANNUAL" | "LIFETIME") : "MONTHLY",
    customNotes: typeof obj.customNotes === "string" ? obj.customNotes : undefined,
    isCustomPlan: Boolean(obj.isCustomPlan),
  };
}

export function parseWhiteLabelConfig(raw: unknown): SchoolWhiteLabelConfig {
  if (!raw || typeof raw !== "object") {
    return { enabled: false, hidePlatformBranding: false };
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled: Boolean(obj.enabled),
    brandName: typeof obj.brandName === "string" ? obj.brandName.trim() : undefined,
    customDomain: typeof obj.customDomain === "string" ? obj.customDomain.trim().toLowerCase() : undefined,
    primaryColor: typeof obj.primaryColor === "string" ? obj.primaryColor.trim() : undefined,
    secondaryColor: typeof obj.secondaryColor === "string" ? obj.secondaryColor.trim() : undefined,
    headerBgColor: typeof obj.headerBgColor === "string" ? obj.headerBgColor.trim() : undefined,
    logoUrl: typeof obj.logoUrl === "string" ? obj.logoUrl.trim() : undefined,
    darkLogoUrl: typeof obj.darkLogoUrl === "string" ? obj.darkLogoUrl.trim() : undefined,
    faviconUrl: typeof obj.faviconUrl === "string" ? obj.faviconUrl.trim() : undefined,
    loginTitle: typeof obj.loginTitle === "string" ? obj.loginTitle.trim() : undefined,
    loginSubtitle: typeof obj.loginSubtitle === "string" ? obj.loginSubtitle.trim() : undefined,
    loginBannerUrl: typeof obj.loginBannerUrl === "string" ? obj.loginBannerUrl.trim() : undefined,
    supportEmail: typeof obj.supportEmail === "string" ? obj.supportEmail.trim() : undefined,
    supportPhone: typeof obj.supportPhone === "string" ? obj.supportPhone.trim() : undefined,
    footerText: typeof obj.footerText === "string" ? obj.footerText.trim() : undefined,
    hidePlatformBranding: Boolean(obj.hidePlatformBranding),
  };
}

export type EffectiveSchoolPlan = {
  tier: PlanTier;
  planName: string;
  isExpired: boolean;
  expiryDate: string | null;
  billingCycle: "MONTHLY" | "ANNUAL" | "LIFETIME";
  limits: PlanLimits;
  modules: Record<ModuleId, boolean>;
};

export function getEffectiveSchoolPlan(
  schoolOrTier: PlanTier | { planTier: PlanTier; planConfig?: unknown },
  maybePlanConfig?: unknown
): EffectiveSchoolPlan {
  const tier: PlanTier =
    typeof schoolOrTier === "string" ? schoolOrTier : schoolOrTier.planTier;
  const configRaw =
    typeof schoolOrTier === "string" ? maybePlanConfig : (schoolOrTier.planConfig ?? maybePlanConfig);
  const basePlan = getPlanDefinition(tier);
  const config = parseSchoolPlanConfig(configRaw);

  const limits: PlanLimits = {
    maxTeachers: config.customLimits?.maxTeachers ?? basePlan.limits.maxTeachers,
    maxStudents: config.customLimits?.maxStudents ?? basePlan.limits.maxStudents,
    maxPapersPerMonth: config.customLimits?.maxPapersPerMonth ?? basePlan.limits.maxPapersPerMonth,
    maxQuestions: config.customLimits?.maxQuestions ?? basePlan.limits.maxQuestions,
    maxAiGenerationsPerMonth: config.customLimits?.maxAiGenerationsPerMonth ?? basePlan.limits.maxAiGenerationsPerMonth,
    storageLimitMb: config.customLimits?.storageLimitMb ?? basePlan.limits.storageLimitMb,
  };

  const isExpired = Boolean(
    config.customExpiryDate && new Date(config.customExpiryDate).getTime() < Date.now()
  );

  const modules = {} as Record<ModuleId, boolean>;
  (Object.keys(AVAILABLE_MODULES) as ModuleId[]).forEach((modId) => {
    // Check if explicitly overridden by Super Admin
    if (config.moduleOverrides && typeof config.moduleOverrides[modId] === "boolean") {
      modules[modId] = config.moduleOverrides[modId]!;
    } else {
      modules[modId] = basePlan.includedModules.includes(modId);
    }
  });

  return {
    tier,
    planName: config.isCustomPlan ? `${basePlan.name} (Custom)` : basePlan.name,
    isExpired,
    expiryDate: config.customExpiryDate ?? null,
    billingCycle: config.billingCycle ?? "MONTHLY",
    limits,
    modules,
  };
}

export function isModuleAccessible(
  school: { planTier: PlanTier; planConfig?: unknown },
  moduleId: ModuleId
): boolean {
  const plan = getEffectiveSchoolPlan(school);
  if (plan.isExpired) return false;
  return Boolean(plan.modules[moduleId]);
}
