import { NextResponse } from "next/server";
import { syncNudgeEvent } from "@/lib/nudgeSync";

/**
 * GET /api/cron/nudges — daily Vercel cron (see vercel.json).
 * Vercel sends `Authorization: Bearer $CRON_SECRET`; this route skips the PIN cookie check.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json(await syncNudgeEvent());
  } catch (err) {
    console.error("Cron nudge sync failed", err);
    return NextResponse.json({ error: "Nudge sync failed" }, { status: 500 });
  }
}
