import { NextResponse } from "next/server";

import { verifyMobileToken } from "@/lib/jwt";
import prisma from "@/lib/prisma";

export const mobileCorsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export function mobileJson(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: {
      ...mobileCorsHeaders,
      "Cache-Control": "no-store",
      ...init?.headers,
    },
  });
}

export type MobileTeacher = {
  id: string;
  name: string;
  email: string;
  schoolId: string;
  schoolName: string;
  schoolSlug: string;
};

type MobileTeacherResult = { teacher: MobileTeacher } | { error: NextResponse };

export async function requireMobileTeacher(req: Request): Promise<MobileTeacherResult> {
  const authorization = req.headers.get("authorization") ?? "";
  const [scheme, token] = authorization.split(" ");

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return {
      error: mobileJson(
        { code: "UNAUTHORIZED", error: "Sign in to continue." },
        { status: 401 }
      ),
    };
  }

  const payload = verifyMobileToken(token);
  if (!payload) {
    return {
      error: mobileJson(
        { code: "UNAUTHORIZED", error: "Your session has expired. Sign in again." },
        { status: 401 }
      ),
    };
  }

  if (payload.role !== "TEACHER") {
    return {
      error: mobileJson(
        { code: "FORBIDDEN", error: "Teacher access is required." },
        { status: 403 }
      ),
    };
  }

  const user = await prisma.user.findFirst({
    where: {
      id: payload.sub,
      schoolId: payload.schoolId,
      role: "TEACHER",
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      schoolId: true,
      school: {
        select: {
          name: true,
          slug: true,
          isActive: true,
        },
      },
    },
  });

  if (!user) {
    return {
      error: mobileJson(
        { code: "UNAUTHORIZED", error: "Your account is no longer available. Sign in again." },
        { status: 401 }
      ),
    };
  }

  if (!user.school.isActive) {
    return {
      error: mobileJson(
        {
          code: "SCHOOL_INACTIVE",
          error: "Your school account is inactive. Contact your school administrator.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    teacher: {
      id: user.id,
      name: user.name ?? "Teacher",
      email: user.email,
      schoolId: user.schoolId,
      schoolName: user.school.name,
      schoolSlug: user.school.slug,
    },
  };
}

export type MobileStudent = {
  id: string;
  name: string;
  email: string;
  schoolId: string;
  schoolName: string;
  schoolSlug: string;
  classLevelId: string | null;
  className: string | null;
};

type MobileStudentResult = { student: MobileStudent } | { error: NextResponse };

export async function requireMobileStudent(req: Request): Promise<MobileStudentResult> {
  const authorization = req.headers.get("authorization") ?? "";
  const [scheme, token] = authorization.split(" ");

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return {
      error: mobileJson(
        { code: "UNAUTHORIZED", error: "Sign in to continue." },
        { status: 401 }
      ),
    };
  }

  const payload = verifyMobileToken(token);
  if (!payload) {
    return {
      error: mobileJson(
        { code: "UNAUTHORIZED", error: "Your session has expired. Sign in again." },
        { status: 401 }
      ),
    };
  }

  if (payload.role !== "STUDENT") {
    return {
      error: mobileJson(
        { code: "FORBIDDEN", error: "Student access is required." },
        { status: 403 }
      ),
    };
  }

  const user = await prisma.user.findFirst({
    where: {
      id: payload.sub,
      schoolId: payload.schoolId,
      role: "STUDENT",
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      schoolId: true,
      classLevelId: true,
      classLevel: {
        select: {
          name: true,
        },
      },
      school: {
        select: {
          name: true,
          slug: true,
          isActive: true,
        },
      },
    },
  });

  if (!user) {
    return {
      error: mobileJson(
        { code: "UNAUTHORIZED", error: "Your account is no longer available. Sign in again." },
        { status: 401 }
      ),
    };
  }

  if (!user.school.isActive) {
    return {
      error: mobileJson(
        {
          code: "SCHOOL_INACTIVE",
          error: "Your school account is inactive. Contact your school administrator.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    student: {
      id: user.id,
      name: user.name ?? "Student",
      email: user.email,
      schoolId: user.schoolId,
      schoolName: user.school.name,
      schoolSlug: user.school.slug,
      classLevelId: user.classLevelId,
      className: user.classLevel?.name ?? null,
    },
  };
}
