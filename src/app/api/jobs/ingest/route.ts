import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parseRawJobAlertText } from "@/lib/jobEligibility";
import { verifyAndFilterJobs } from "@/lib/jobVerifier";
import { JobFeedItem } from "@/types/prep";

interface IngestEmailInput {
  messageId?: string;
  from?: string;
  subject?: string;
  date?: string;
  bodyText?: string;
}

export async function POST(request: Request) {
  const configuredSecret = process.env.JOB_INGEST_SECRET;
  if (!configuredSecret) {
    return NextResponse.json(
      { error: "JOB_INGEST_SECRET is not configured on this server." },
      { status: 503 }
    );
  }

  const providedSecret = request.headers.get("x-ingest-secret");
  if (!providedSecret || providedSecret !== configuredSecret) {
    return NextResponse.json({ error: "Unauthorized ingest secret." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      emails?: IngestEmailInput[];
      rawText?: string;
      source?: string;
    };

    const collected: JobFeedItem[] = [];

    if (Array.isArray(body.emails)) {
      for (const em of body.emails) {
        const sender = String(em.from || "").toLowerCase();
        let source = "Gmail Alert";
        if (sender.includes("linkedin")) source = "Gmail: LinkedIn";
        else if (sender.includes("unstop")) source = "Gmail: Unstop";
        else if (sender.includes("wellfound") || sender.includes("angel")) source = "Gmail: Wellfound";
        else if (sender.includes("instahyre")) source = "Gmail: Instahyre";
        else if (sender.includes("cutshort")) source = "Gmail: Cutshort";
        else if (sender.includes("peerlist")) source = "Gmail: Peerlist";
        else if (sender.includes("internshala")) source = "Gmail: Internshala";
        else if (sender.includes("ycombinator")) source = "Gmail: YC";

        const combined = `${em.subject || ""}\n${em.bodyText || ""}`;
        const parsed = parseRawJobAlertText(combined, source);
        collected.push(...parsed);
      }
    } else if (body.rawText) {
      collected.push(...parseRawJobAlertText(body.rawText, body.source || "Gmail Alert"));
    }

    const { alive, droppedCount } = await verifyAndFilterJobs(collected, 6);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    let savedToSupabase = false;

    if (supabaseUrl && supabaseKey && alive.length > 0) {
      const sb = createClient(supabaseUrl, supabaseKey);
      const rows = alive.map((item) => ({
        id: item.id,
        title: item.title,
        company: item.company,
        location: item.location,
        source: item.source,
        url: item.url,
        posted_at: item.posted_at,
        summary: item.summary,
        tags: item.tags,
        fetched_at: new Date().toISOString(),
      }));
      const { error } = await sb.from("job_feed_cache").upsert(rows, { onConflict: "id" });
      savedToSupabase = !error;
    }

    return NextResponse.json({
      ingested: alive.length,
      droppedExpired: droppedCount,
      savedToSupabase,
      items: alive,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to ingest email alerts" },
      { status: 400 }
    );
  }
}
