import { NextResponse } from "next/server";
import { z } from "zod";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { markNotificationsRead } from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const readSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    all: z.boolean().optional(),
  })
  .refine((value) => value.all === true || Boolean(value.id), {
    message: "Choose a notification or mark all as read.",
  });

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function POST(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) {
      return auth.error;
    }

    const parsed = readSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Invalid request.",
        },
        { status: 400 }
      );
    }

    const result = await markNotificationsRead(
      auth.teacher.id,
      parsed.data.all ? undefined : parsed.data.id
    );

    return mobileJson(result, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/notifications/read] failed", error);
    return mobileJson(
      { error: "Could not update notifications." },
      { status: 500 }
    );
  }
}
