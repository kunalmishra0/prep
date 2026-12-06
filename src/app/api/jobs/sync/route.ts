import { NextResponse } from "next/server";
import { ATSWatchTarget, JobFeedItem } from "@/types/prep";
import { INITIAL_ATS_WATCHLIST } from "@/data/resources-data";
import { dedupeJobs, evaluateKunalEligibility, inferTrackTags } from "@/lib/jobEligibility";
import { verifyAndFilterJobs } from "@/lib/jobVerifier";

function buildTags(
  baseTags: string[],
  workMode?: "India" | "Global Remote",
  roleType?: "Internship" | "Student / Grad 2028",
  unpaid?: boolean
): string[] {
  const tags = [...baseTags];
  if (workMode && !tags.includes(workMode)) tags.push(workMode);
  if (roleType && !tags.includes(roleType)) tags.push(roleType);
  if (unpaid && !tags.includes("Unpaid")) tags.push("Unpaid");
  return Array.from(new Set(tags));
}

async function fetchGitHubSarthzkTracker(): Promise<JobFeedItem[]> {
  const res = await fetch(
    "https://raw.githubusercontent.com/Sarthzk/internship-tracker/main/data/listings.json",
    { signal: AbortSignal.timeout(6000), cache: "no-store" }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as Array<Record<string, unknown>>;
  if (!Array.isArray(data)) return [];

  const out: JobFeedItem[] = [];
  for (let i = 0; i < data.length && out.length < 30; i++) {
    const row = data[i];
    const title = String(row.title || row.role || "Software / Tech Intern");
    const company = String(row.company || "India Tech");
    const location = String(row.location || "India");
    const summary = String(row.category || row.notes || "Indian tech internship listing.");
    const decision = evaluateKunalEligibility({ title, company, location, summary });
    if (!decision.eligible) continue;

    out.push({
      id: `gh_sarthzk_${i}_${company.slice(0, 10).replace(/\W+/g, "")}`,
      title,
      company,
      location,
      source: "GitHub India (Sarthzk)",
      url: String(row.url || row.link || "https://github.com/Sarthzk/internship-tracker"),
      posted_at: String(row.date_posted || row.posted || "Active"),
      summary,
      workMode: decision.workMode,
      roleType: decision.roleType,
      unpaid: decision.unpaid,
      tags: buildTags(inferTrackTags(title, summary), decision.workMode, decision.roleType, decision.unpaid),
    });
  }
  return out;
}

async function fetchInternscanIndia(): Promise<JobFeedItem[]> {
  const urls = [
    "https://raw.githubusercontent.com/vishnunandan555/internscan/main/in/api/active.json",
    "https://internscan.dev/in/api/active.json",
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
      if (!res.ok) continue;
      const json = (await res.json()) as
        | Array<Record<string, unknown>>
        | { jobs?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> };
      const rows = Array.isArray(json) ? json : json.jobs || json.data || [];
      if (!Array.isArray(rows) || rows.length === 0) continue;

      const out: JobFeedItem[] = [];
      for (let i = 0; i < rows.length && out.length < 30; i++) {
        const r = rows[i];
        const title = String(r.title || r.role || "Software Engineering Intern");
        const company = String(r.company || r.company_name || "India Startup");
        const location = String(r.location || "India");
        const summary = String(r.category || r.description || "Verified India internship listing.");
        const applyUrl = String(r.url || r.apply_url || r.link || "");
        if (!applyUrl) continue;

        const decision = evaluateKunalEligibility({ title, company, location, summary });
        if (!decision.eligible) continue;

        out.push({
          id: `internscan_in_${i}_${company.slice(0, 10).replace(/\W+/g, "")}`,
          title,
          company,
          location,
          source: "Internscan India",
          url: applyUrl,
          posted_at: String(r.date_posted || r.posted_at || "Active").slice(0, 10),
          summary: summary.slice(0, 180),
          workMode: decision.workMode,
          roleType: decision.roleType,
          unpaid: decision.unpaid,
          tags: buildTags(inferTrackTags(title, summary), decision.workMode, decision.roleType, decision.unpaid),
        });
      }
      if (out.length > 0) return out;
    } catch {
      // Try next endpoint
    }
  }
  return [];
}

async function fetchMarkdownTrackerIndia(): Promise<JobFeedItem[]> {
  const res = await fetch(
    "https://raw.githubusercontent.com/SuryaHarikrishnan/2027-internship-tracker/main/README.md",
    { signal: AbortSignal.timeout(6000), cache: "no-store" }
  );
  if (!res.ok) return [];
  const md = await res.text();
  const out: JobFeedItem[] = [];

  for (const line of md.split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) continue;
    const cells = line
      .split("|")
      .map((c) => c.trim())
      .filter(Boolean);
    if (cells.length < 3) continue;
    if (/^[-:]+$/.test(cells[0]) || /^company$/i.test(cells[0])) continue;

    const company = cells[0].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
    const role = cells[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
    const location = cells[2].trim();
    const linkMatch = line.match(/https?:\/\/[^\s)>"]+/) || [];
    const url = linkMatch[0];
    if (!url || !company || !role) continue;

    // Require explicit eligibility (this tracker includes US companies, so geo filter strips US-only strictly)
    const decision = evaluateKunalEligibility({ title: role, company, location, summary: cells.join(" ") });
    if (!decision.eligible) continue;

    out.push({
      id: `md_tracker_${out.length}_${company.slice(0, 10).replace(/\W+/g, "")}`,
      title: role,
      company,
      location,
      source: "Internship Tracker (India/Global)",
      url,
      posted_at: cells[3] || "Recent",
      summary: "Parsed from community internship repository (India/Global Remote verified).",
      workMode: decision.workMode,
      roleType: decision.roleType,
      unpaid: decision.unpaid,
      tags: buildTags(inferTrackTags(role), decision.workMode, decision.roleType, decision.unpaid),
    });
    if (out.length >= 20) break;
  }
  return out;
}

async function fetchRemotiveGlobal(): Promise<JobFeedItem[]> {
  const res = await fetch("https://remotive.com/api/remote-jobs?category=software-dev&limit=50", {
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
  const out: JobFeedItem[] = [];

  for (const j of json.jobs || []) {
    const title = String(j.title || "");
    const company = String(j.company_name || "");
    const location = String(j.candidate_required_location || "Remote");
    const tagsArr = Array.isArray(j.tags) ? j.tags.map(String) : [];
    const summary = `${tagsArr.slice(0, 5).join(" · ")} (${location})`;

    const decision = evaluateKunalEligibility({ title, company, location, summary });
    if (!decision.eligible) continue;

    out.push({
      id: `remotive_${j.id}`,
      title,
      company,
      location,
      source: "Remotive (Global Remote)",
      url: String(j.url || ""),
      posted_at: String(j.publication_date || "").slice(0, 10) || "Recent",
      summary,
      workMode: decision.workMode,
      roleType: decision.roleType,
      unpaid: decision.unpaid,
      tags: buildTags(inferTrackTags(title, summary), decision.workMode, decision.roleType, decision.unpaid),
    });
  }
  return out;
}

async function fetchATSTarget(target: ATSWatchTarget): Promise<JobFeedItem[]> {
  if (target.provider === "greenhouse") {
    const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${target.slug}/jobs`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
    const out: JobFeedItem[] = [];
    for (const j of data.jobs || []) {
      const title = String(j.title || "");
      const location = String((j.location as { name?: string })?.name || "Bengaluru / India");
      const decision = evaluateKunalEligibility({
        title,
        company: target.company,
        location,
        summary: "Direct Greenhouse career board listing.",
      });
      if (!decision.eligible) continue;
      out.push({
        id: `gh_ats_${target.slug}_${j.id}`,
        title,
        company: target.company,
        location,
        source: `Greenhouse (${target.company})`,
        url: String(j.absolute_url || ""),
        posted_at: String(j.updated_at || "").slice(0, 10) || "Active",
        summary: "Direct company ATS posting (verified intern/student eligible).",
        workMode: decision.workMode,
        roleType: decision.roleType,
        unpaid: decision.unpaid,
        tags: buildTags(["Startup ATS", ...inferTrackTags(title)], decision.workMode, decision.roleType, decision.unpaid),
      });
    }
    return out;
  }

  if (target.provider === "lever") {
    const res = await fetch(`https://api.lever.co/v0/postings/${target.slug}?mode=json`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(data)) return [];
    const out: JobFeedItem[] = [];
    for (const j of data) {
      const title = String(j.text || "");
      const cats = j.categories as { location?: string; team?: string } | undefined;
      const location = String(cats?.location || "India / Remote");
      const summary = String(cats?.team || "Direct Lever posting.");
      const decision = evaluateKunalEligibility({ title, company: target.company, location, summary });
      if (!decision.eligible) continue;
      out.push({
        id: `lever_${target.slug}_${j.id}`,
        title,
        company: target.company,
        location,
        source: `Lever (${target.company})`,
        url: String(j.hostedUrl || ""),
        posted_at: "Active",
        summary,
        workMode: decision.workMode,
        roleType: decision.roleType,
        unpaid: decision.unpaid,
        tags: buildTags(["Startup ATS", ...inferTrackTags(title, summary)], decision.workMode, decision.roleType, decision.unpaid),
      });
    }
    return out;
  }

  if (target.provider === "ashby") {
    const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${target.slug}`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
    const out: JobFeedItem[] = [];
    for (const j of data.jobs || []) {
      const title = String(j.title || "");
      const location = String(j.location || "India / Remote");
      const summary = String(j.department || "Direct Ashby startup posting.");
      const decision = evaluateKunalEligibility({ title, company: target.company, location, summary });
      if (!decision.eligible) continue;
      out.push({
        id: `ashby_${target.slug}_${j.id}`,
        title,
        company: target.company,
        location,
        source: `Ashby (${target.company})`,
        url: String(j.jobUrl || j.applyUrl || ""),
        posted_at: String(j.publishedAt || "").slice(0, 10) || "Active",
        summary,
        workMode: decision.workMode,
        roleType: decision.roleType,
        unpaid: decision.unpaid,
        tags: buildTags(["Startup ATS", ...inferTrackTags(title, summary)], decision.workMode, decision.roleType, decision.unpaid),
      });
    }
    return out;
  }

  return [];
}

async function fetchRedditDiscussions(): Promise<JobFeedItem[]> {
  const urls = [
    "https://www.reddit.com/r/developersIndia/search.json?q=intern+OR+internship+OR+hiring+OR+2028&restrict_sr=1&sort=new&t=week&limit=12",
  ];
  const results: JobFeedItem[] = [];

  for (const url of urls) {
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
        const title = String(d.title || "");
        const body = String(d.selftext || "");
        const decision = evaluateKunalEligibility({
          title,
          location: "India",
          summary: body.slice(0, 400),
          requireExplicitInternSignal: true,
        });
        if (!decision.eligible) continue;

        results.push({
          id: `reddit_${d.id}`,
          title,
          company: `r/${String(d.subreddit || "developersIndia")}`,
          location: "India (Discussion)",
          source: "Reddit India",
          url: `https://www.reddit.com${String(d.permalink || "")}`,
          posted_at: new Date(Number(d.created_utc || 0) * 1000).toISOString().slice(0, 10),
          summary: body.slice(0, 180) || "India community thread.",
          workMode: "India",
          roleType: decision.roleType,
          unpaid: decision.unpaid,
          tags: buildTags(["Discussion", ...inferTrackTags(title)], "India", decision.roleType, decision.unpaid),
        });
      }
    } catch {
      // Ignore transient Reddit timeout
    }
  }
  return results;
}

async function fetchHNInternships(): Promise<JobFeedItem[]> {
  const res = await fetch(
    "https://hn.algolia.com/api/v1/search_by_date?query=intern+remote+india+OR+worldwide&tags=comment&hitsPerPage=20",
    { signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { hits?: Array<Record<string, unknown>> };
  const results: JobFeedItem[] = [];

  for (const h of data.hits || []) {
    const plain = String(h.comment_text || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!plain) continue;

    const decision = evaluateKunalEligibility({
      title: plain.slice(0, 100),
      location: /\bindia\b/i.test(plain) ? "India" : plain.slice(0, 160),
      summary: plain.slice(0, 500),
      requireExplicitInternSignal: true,
    });
    if (!decision.eligible) continue;

    results.push({
      id: `hn_${h.objectID}`,
      title: plain.slice(0, 88) + (plain.length > 88 ? "..." : ""),
      company: `HN (${String(h.author || "whoishiring")})`,
      location: decision.workMode === "India" ? "India" : "Global Remote",
      source: "Hacker News",
      url: `https://news.ycombinator.com/item?id=${h.objectID}`,
      posted_at: String(h.created_at || "").slice(0, 10),
      summary: plain.slice(0, 200),
      workMode: decision.workMode,
      roleType: decision.roleType,
      unpaid: decision.unpaid,
      tags: buildTags(["Discussion", ...inferTrackTags(plain)], decision.workMode, decision.roleType, decision.unpaid),
    });
  }
  return results.slice(0, 8);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      atsWatchlist?: ATSWatchTarget[];
    };
    const watchlist =
      body.atsWatchlist && body.atsWatchlist.length > 0 ? body.atsWatchlist : INITIAL_ATS_WATCHLIST;

    const settled = await Promise.allSettled([
      fetchInternscanIndia(),
      fetchGitHubSarthzkTracker(),
      fetchMarkdownTrackerIndia(),
      fetchRemotiveGlobal(),
      fetchRedditDiscussions(),
      fetchHNInternships(),
      ...watchlist.map((t) => fetchATSTarget(t)),
    ]);

    const rawItems: JobFeedItem[] = [];
    for (const res of settled) {
      if (res.status === "fulfilled") {
        rawItems.push(...res.value);
      }
    }

    const deduped = dedupeJobs(rawItems);
    const { alive: items, droppedCount } = await verifyAndFilterJobs(deduped, 8);
    const sourceCounts: Record<string, number> = {};
    for (const item of items) {
      sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
    }

    return NextResponse.json({
      syncedAt: new Date().toISOString(),
      total: items.length,
      droppedExpired: droppedCount,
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
