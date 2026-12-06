import { NextResponse } from "next/server";
import { ATSWatchTarget, JobFeedItem } from "@/types/prep";
import { INITIAL_ATS_WATCHLIST } from "@/data/resources-data";

const RELEVANT_RE =
  /\b(intern|internship|fresher|new grad|junior|2027|sde|software|backend|full[- ]?stack|ai|ml|machine learning|llm|agent|rag|python|fde|forward deployed)\b/i;

function matchesRelevant(text: string): boolean {
  return RELEVANT_RE.test(text);
}

async function fetchGitHubIndiaTracker(): Promise<JobFeedItem[]> {
  const res = await fetch(
    "https://raw.githubusercontent.com/Sarthzk/internship-tracker/main/data/listings.json",
    { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as Array<Record<string, unknown>>;
  if (!Array.isArray(data)) return [];

  return data
    .filter((row) => {
      const title = String(row.title || row.role || "");
      return matchesRelevant(`${title} ${row.company || ""}`);
    })
    .slice(0, 20)
    .map((row, idx) => ({
      id: `gh_sarthzk_${idx}_${String(row.company || "").slice(0, 12)}`,
      title: String(row.title || row.role || "Software / Tech Intern"),
      company: String(row.company || "India Tech"),
      location: String(row.location || "India"),
      source: "GitHub India Tracker",
      url: String(row.url || row.link || "https://github.com/Sarthzk/internship-tracker"),
      posted_at: String(row.date_posted || row.posted || "Recent"),
      summary: String(row.category || row.notes || "Aggregated from Indian tech career pages."),
      tags: ["India", "Internship"],
    }));
}

async function fetchATSTarget(target: ATSWatchTarget): Promise<JobFeedItem[]> {
  if (target.provider === "greenhouse") {
    const res = await fetch(
      `https://boards-api.greenhouse.io/v1/boards/${target.slug}/jobs`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
    return (data.jobs || [])
      .filter((j) => matchesRelevant(String(j.title || "")))
      .slice(0, 6)
      .map((j) => ({
        id: `gh_ats_${target.slug}_${j.id}`,
        title: String(j.title || ""),
        company: target.company,
        location: String((j.location as { name?: string })?.name || "Bengaluru / Remote"),
        source: `Greenhouse (${target.company})`,
        url: String(j.absolute_url || ""),
        posted_at: String(j.updated_at || "").slice(0, 10) || "Active",
        summary: "Direct ATS career board listing.",
        tags: ["Startup ATS", target.company],
      }));
  }

  if (target.provider === "lever") {
    const res = await fetch(
      `https://api.lever.co/v0/postings/${target.slug}?mode=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(data)) return [];
    return data
      .filter((j) => matchesRelevant(String(j.text || "")))
      .slice(0, 6)
      .map((j) => ({
        id: `lever_${target.slug}_${j.id}`,
        title: String(j.text || ""),
        company: target.company,
        location: String((j.categories as { location?: string })?.location || "India / Remote"),
        source: `Lever (${target.company})`,
        url: String(j.hostedUrl || ""),
        posted_at: "Active",
        summary: String((j.categories as { team?: string })?.team || "Direct Lever posting."),
        tags: ["Startup ATS", target.company],
      }));
  }

  if (target.provider === "ashby") {
    const res = await fetch(
      `https://api.ashbyhq.com/posting-api/job-board/${target.slug}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
    return (data.jobs || [])
      .filter((j) => matchesRelevant(String(j.title || "")))
      .slice(0, 6)
      .map((j) => ({
        id: `ashby_${target.slug}_${j.id}`,
        title: String(j.title || ""),
        company: target.company,
        location: String(j.location || "India / Remote"),
        source: `Ashby (${target.company})`,
        url: String(j.jobUrl || j.applyUrl || ""),
        posted_at: String(j.publishedAt || "").slice(0, 10) || "Active",
        summary: String(j.department || "Direct Ashby startup posting."),
        tags: ["Startup ATS", target.company],
      }));
  }

  return [];
}

async function fetchRedditDiscussions(): Promise<JobFeedItem[]> {
  const subs = [
    "https://www.reddit.com/r/developersIndia/search.json?q=internship+OR+hiring+OR+OA&restrict_sr=1&sort=new&t=week&limit=10",
    "https://www.reddit.com/r/internships/search.json?q=software+OR+AI+OR+ML+OR+2027&restrict_sr=1&sort=new&t=week&limit=8",
  ];
  const results: JobFeedItem[] = [];

  for (const url of subs) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "PrepHQ-PersonalTracker/1.0" },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        data?: { children?: Array<{ data: Record<string, unknown> }> };
      };
      for (const child of json.data?.children || []) {
        const d = child.data;
        results.push({
          id: `reddit_${d.id}`,
          title: String(d.title || ""),
          company: `r/${String(d.subreddit || "reddit")}`,
          location: "Discussion",
          source: "Reddit Discussion",
          url: `https://www.reddit.com${String(d.permalink || "")}`,
          posted_at: new Date(Number(d.created_utc || 0) * 1000).toISOString().slice(0, 10),
          summary: String(d.selftext || "").slice(0, 180) || "Community thread on upcoming drives/OAs.",
          tags: ["Discussion", `r/${String(d.subreddit || "")}`],
        });
      }
    } catch {
      // Ignore individual subreddit timeout
    }
  }
  return results;
}

async function fetchHNInternships(): Promise<JobFeedItem[]> {
  const res = await fetch(
    "https://hn.algolia.com/api/v1/search_by_date?query=intern+OR+hiring+AI+python&tags=comment&hitsPerPage=12",
    { signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { hits?: Array<Record<string, unknown>> };
  return (data.hits || [])
    .filter((h) => matchesRelevant(String(h.comment_text || "")))
    .slice(0, 8)
    .map((h) => {
      const plain = String(h.comment_text || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return {
        id: `hn_${h.objectID}`,
        title: plain.slice(0, 85) + (plain.length > 85 ? "..." : ""),
        company: `HN (${String(h.author || "whoishiring")})`,
        location: "Remote / Startup",
        source: "Hacker News",
        url: `https://news.ycombinator.com/item?id=${h.objectID}`,
        posted_at: String(h.created_at || "").slice(0, 10),
        summary: plain.slice(0, 200),
        tags: ["HN", "Startup"],
      };
    });
}

async function fetchArbeitnow(): Promise<JobFeedItem[]> {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api", {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
  return (json.data || [])
    .filter((j) => matchesRelevant(`${j.title || ""} ${(j.tags as string[] || []).join(" ")}`))
    .slice(0, 8)
    .map((j) => ({
      id: `arbeit_${j.slug}`,
      title: String(j.title || ""),
      company: String(j.company_name || ""),
      location: j.remote ? "Remote" : String(j.location || "Global"),
      source: "Arbeitnow API",
      url: String(j.url || ""),
      posted_at: "Recent",
      summary: Array.isArray(j.tags) ? j.tags.slice(0, 4).join(" · ") : "Tech role",
      tags: ["Remote/Global"],
    }));
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      atsWatchlist?: ATSWatchTarget[];
    };
    const watchlist =
      body.atsWatchlist && body.atsWatchlist.length > 0
        ? body.atsWatchlist
        : INITIAL_ATS_WATCHLIST;

    const settled = await Promise.allSettled([
      fetchGitHubIndiaTracker(),
      fetchRedditDiscussions(),
      fetchHNInternships(),
      fetchArbeitnow(),
      ...watchlist.map((t) => fetchATSTarget(t)),
    ]);

    const items: JobFeedItem[] = [];
    const sourceCounts: Record<string, number> = {};

    for (const res of settled) {
      if (res.status === "fulfilled") {
        for (const item of res.value) {
          items.push(item);
          sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
        }
      }
    }

    return NextResponse.json({
      syncedAt: new Date().toISOString(),
      total: items.length,
      sourceCounts,
      items,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Job sync failed",
        items: [],
      },
      { status: 500 }
    );
  }
}
