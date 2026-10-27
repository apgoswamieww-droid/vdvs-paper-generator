import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getNotifications, sweepReminders } from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function GET(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) {
      return auth.error;
    }

    const url = new URL(req.url);
    const rawLimit = Number(url.searchParams.get("limit") ?? "20");
    const rawOffset = Number(url.searchParams.get("offset") ?? "0");
    const limit = Number.isFinite(rawLimit) ? rawLimit : 20;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;
    const unreadOnly = url.searchParams.get("unread") === "1";

    await sweepReminders(auth.teacher.schoolId);

    const feed = await getNotifications(auth.teacher.id, {
      limit,
      offset,
      unreadOnly,
    });

    return mobileJson({ ok: true, ...feed }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/notifications] failed", error);
    return mobileJson(
      { error: "Could not load notifications." },
      { status: 500 }
    );
  }
}
