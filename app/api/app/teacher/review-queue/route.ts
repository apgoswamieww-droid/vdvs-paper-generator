import { NextResponse } from "next/server";
import { z } from "zod";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { listTeacherReviewQueue } from "@/lib/teacher-questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reviewQueueQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
});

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
    const parsed = reviewQueueQuerySchema.safeParse(
      Object.fromEntries(url.searchParams.entries())
    );
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_QUERY",
          error: "Check the search and try again.",
        },
        { status: 400 }
      );
    }

    const data = await listTeacherReviewQueue(auth.teacher, parsed.data);
    return mobileJson(data, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/review-queue] failed", error);
    return mobileJson(
      { error: "Could not load your review queue." },
      { status: 500 }
    );
  }
}
