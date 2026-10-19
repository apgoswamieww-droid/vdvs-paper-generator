import { NextResponse } from "next/server";
import { aiStatus } from "@/lib/ai/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ------------------------------------------------------------------
//  GET /api/ai/status
//  Lightweight health probe for the configured AI provider
//  (Gemini, OmniRoute, or OpenCode). Powers the admin status pill.
//  Session is enforced by middleware (route is not in publicPaths).
// ------------------------------------------------------------------

export async function GET() {
  const gateway = await aiStatus();
  return NextResponse.json({ ok: true, gateway });
}
