import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const subscribeSchema = z.object({
  token: z.string().min(1).max(2048),
  platform: z.string().trim().max(20).optional().default("EXPO_RN"),
});

const unsubscribeSchema = z.object({
  token: z.string().min(1).max(2048),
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

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return mobileJson({ error: "Invalid payload." }, { status: 400 });
    }

    const parsed = subscribeSchema.safeParse(raw);
    if (!parsed.success) {
      return mobileJson({ error: "Invalid push token payload." }, { status: 400 });
    }

    const { token, platform } = parsed.data;
    const userAgent = req.headers.get("user-agent")?.slice(0, 255) ?? "expo-mobile";

    const row = await prisma.pushSubscription.upsert({
      where: { endpoint: token },
      create: {
        userId: auth.teacher.id,
        endpoint: token,
        p256dh: "expo",
        auth: "expo",
        platform,
        userAgent,
        lastSeenAt: new Date(),
      },
      update: {
        userId: auth.teacher.id,
        platform,
        userAgent,
        lastSeenAt: new Date(),
      },
      select: { id: true },
    });

    return mobileJson({ ok: true, id: row.id }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/notifications/subscribe] failed", error);
    return mobileJson({ error: "Could not register push token." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) {
      return auth.error;
    }

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return mobileJson({ error: "Invalid payload." }, { status: 400 });
    }

    const parsed = unsubscribeSchema.safeParse(raw);
    if (!parsed.success) {
      return mobileJson({ error: "Invalid payload." }, { status: 400 });
    }

    const result = await prisma.pushSubscription.deleteMany({
      where: { endpoint: parsed.data.token, userId: auth.teacher.id },
    });

    return mobileJson({ ok: true, removed: result.count }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/notifications/subscribe DELETE] failed", error);
    return mobileJson({ error: "Could not remove push token." }, { status: 500 });
  }
}

