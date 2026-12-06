import { NextResponse } from "next/server";
import { parseRawJobAlertText } from "@/lib/jobEligibility";
import { verifyAndFilterJobs } from "@/lib/jobVerifier";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { rawText?: string; source?: string };
    const rawText = String(body.rawText || "").trim();
    if (!rawText) {
      return NextResponse.json({ items: [], count: 0 });
    }
    const parsed = parseRawJobAlertText(rawText, body.source || "Email Alert Paste");
    const { alive, droppedCount } = await verifyAndFilterJobs(parsed, 6);
    return NextResponse.json({
      items: alive,
      count: alive.length,
      droppedExpired: droppedCount,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to parse alert text", items: [] },
      { status: 400 }
    );
  }
}
