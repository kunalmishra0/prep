import { NextResponse } from "next/server";
import { parseRawJobAlertText } from "@/lib/jobEligibility";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { rawText?: string; source?: string };
    const rawText = String(body.rawText || "").trim();
    if (!rawText) {
      return NextResponse.json({ items: [], count: 0 });
    }
    const items = parseRawJobAlertText(rawText, body.source || "Email Alert Paste");
    return NextResponse.json({
      items,
      count: items.length,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to parse alert text", items: [] },
      { status: 400 }
    );
  }
}
