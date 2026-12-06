import { NextResponse } from "next/server";
import { verifyAndFilterJobs } from "@/lib/jobVerifier";
import { JobFeedItem } from "@/types/prep";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { items?: JobFeedItem[] };
    const items = Array.isArray(body.items) ? body.items : [];
    const { alive, droppedCount } = await verifyAndFilterJobs(items, 8);
    return NextResponse.json({
      alive,
      total: alive.length,
      droppedCount,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Verification failed" },
      { status: 500 }
    );
  }
}
