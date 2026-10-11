import { NextResponse } from "next/server";

/**
 * GET /api/health
 * Health check endpoint — returns service status.
 * Useful for monitoring, deployment checks, and uptime services.
 */
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "school-paper-gen",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
    },
    { status: 200, headers: corsHeaders }
  );
}
