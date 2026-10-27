import { NextResponse } from "next/server";

import { readAppConfig, toInitPayload } from "@/lib/app-config";
import { getSchoolBrandingBySlug } from "@/lib/school-branding";

export const runtime = "nodejs";
// Fresh on every boot check — a maintenance flip must reach clients immediately.
export const dynamic = "force-dynamic";

/**
 * GET /api/app/init[?school=<slug>] — PUBLIC (listed in middleware `publicPaths`).
 *
 * React Native calls this as soon as it launches:
 *   - maintenance_mode=true  → show the Under Maintenance screen
 *   - installed version < android/ios version while the matching
 *     compulsory_update flag is on → force the user to the store
 *
 * When a school code is supplied, the resolved white-label branding is
 * included so the app can paint the branded login immediately.
 */
export async function GET(req: Request) {
  try {
    const schoolParam = new URL(req.url).searchParams.get("school");

    let branding = null;
    if (schoolParam && schoolParam.trim()) {
      branding = await getSchoolBrandingBySlug(schoolParam);
      if (!branding) {
        return NextResponse.json(
          {
            code: "SCHOOL_NOT_FOUND",
            error: "We could not find an active school with that code.",
          },
          { status: 404 }
        );
      }
    }

    const config = await readAppConfig();
    return NextResponse.json(toInitPayload(config, branding), { status: 200 });
  } catch (err) {
    console.error("[/api/app/init] failed", err);
    return NextResponse.json(
      { error: "Could not load app configuration." },
      { status: 500 }
    );
  }
}
