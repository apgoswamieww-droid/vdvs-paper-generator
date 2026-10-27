import { NextResponse } from "next/server";

import { getSchoolBrandingBySlug } from "@/lib/school-branding";

export const runtime = "nodejs";
// Branding must reflect a super-admin save on the very next app launch.
export const dynamic = "force-dynamic";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

/**
 * GET /api/app/branding?school=<slug>
 * PUBLIC. Validates a school code and returns the resolved, non-sensitive
 * branding profile used by the mobile school picker and the login screen.
 */
export async function GET(req: Request) {
  try {
    const slug = new URL(req.url).searchParams.get("school");
    if (!slug || !slug.trim()) {
      return NextResponse.json(
        { error: "A school code is required." },
        { status: 400, headers: { ...corsHeaders, "Cache-Control": "no-store" } }
      );
    }

    const branding = await getSchoolBrandingBySlug(slug);
    if (!branding) {
      return NextResponse.json(
        {
          code: "SCHOOL_NOT_FOUND",
          error: "We could not find an active school with that code.",
        },
        { status: 404, headers: { ...corsHeaders, "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(branding, {
      status: 200,
      headers: { ...corsHeaders, "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[/api/app/branding] failed", error);
    return NextResponse.json(
      { error: "Could not load school branding." },
      { status: 500, headers: { ...corsHeaders, "Cache-Control": "no-store" } }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}
