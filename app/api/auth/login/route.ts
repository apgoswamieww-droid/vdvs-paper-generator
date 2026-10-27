import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { signMobileToken } from "@/lib/jwt";
import { resolveSchoolBranding } from "@/lib/school-branding";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

/**
 * OPTIONS /api/auth/login
 * Preflight CORS handler for mobile web and cross-origin requests.
 */
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

/**
 * POST /api/auth/login
 * Direct credential sign-in for the SchoolPaperGen mobile application.
 *
 * RESTRICTED: Only accounts with role 'TEACHER' or 'STUDENT' are allowed to sign in.
 * Administrators (SUPER_ADMIN, SCHOOL_ADMIN) are directed to the web dashboard.
 */
export async function POST(req: Request) {
  try {
    let body: { email?: string; password?: string };
    try {
      const rawText = await req.text();
      body = rawText ? JSON.parse(rawText) : {};
    } catch (parseErr) {
      console.error("[/api/auth/login] body parse error:", parseErr);
      return NextResponse.json(
        { message: "Invalid JSON request body." },
        { status: 400, headers: corsHeaders }
      );
    }

    const { email, password } = body;

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        { message: "School email is required." },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { message: "Password is required." },
        { status: 400, headers: corsHeaders }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: "insensitive" },
      },
      include: {
        school: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            isActive: true,
            whiteLabelConfig: true,
          },
        },
      },
    });

    if (!user || !user.isActive || !user.passwordHash) {
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401, headers: corsHeaders }
      );
    }

    // Check school active status
    if (user.school && !user.school.isActive) {
      return NextResponse.json(
        { message: "Your school account is deactivated. Please contact your school administrator." },
        { status: 403, headers: corsHeaders }
      );
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401, headers: corsHeaders }
      );
    }

    // Strict Role Restriction: Only TEACHER and STUDENT are allowed
    if (user.role !== "TEACHER" && user.role !== "STUDENT") {
      return NextResponse.json(
        {
          message:
            "Access restricted: Only Teachers and Students can sign in to the mobile application. Administrators please use the web dashboard.",
        },
        { status: 403, headers: corsHeaders }
      );
    }

    // Generate mobile JWT token
    const token = signMobileToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      schoolId: user.schoolId,
    });

    const branding = user.school ? resolveSchoolBranding(user.school) : null;

    return NextResponse.json(
      {
        token,
        accessToken: token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          schoolId: user.schoolId,
          school_id: user.schoolId,
          schoolName: user.school?.name ?? "",
          schoolSlug: user.school?.slug ?? "",
        },
        branding,
      },
      {
        status: 200,
        headers: corsHeaders,
      }
    );
  } catch (error) {
    console.error("[/api/auth/login] unexpected error:", error);
    return NextResponse.json(
      { message: "An unexpected server error occurred. Please try again later." },
      { status: 500, headers: corsHeaders }
    );
  }
}
