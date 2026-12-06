import { JobFeedItem } from "@/types/prep";

export type VerifyResultStatus = "verified" | "unverified_auth" | "dead";

const SOFT_404_RE =
  /posting\s+not\s+found|job\s+not\s+found|the\s+job\s+you\s+are\s+looking\s+for|no\s+longer\s+accepting\s+applications|no\s+longer\s+accepting\s+responses|position\s+has\s+been\s+filled|this\s+job\s+is\s+no\s+longer\s+available|this\s+position\s+is\s+closed|this\s+role\s+has\s+been\s+closed|job\s+has\s+expired|sorry,\s+we\s+couldn['’]t\s+find|requisition\s+is\s+closed|application\s+window\s+(?:is\s+)?closed|404\s*[-–|]\s*page\s+not\s+found/i;

const BOT_GATE_DOMAINS_RE =
  /(^|\.)((linkedin|wellfound|angel|naukri|instahyre|cutshort|internshala|glassdoor|indeed)\.)/i;

async function readSnippetLower(res: Response, maxBytes = 32768): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let out = "";
  try {
    while (out.length < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      out += decoder.decode(value, { stream: true });
    }
  } catch {
    // Partial read is fine
  } finally {
    reader.cancel().catch(() => {});
  }
  return out.toLowerCase();
}

export async function verifyPostingUrl(rawUrl: string): Promise<VerifyResultStatus> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "dead";
  } catch {
    return "dead";
  }

  const host = parsed.hostname.toLowerCase();

  // Direct fast JSON checks for Greenhouse & Lever single-posting links
  const ghMatch = rawUrl.match(
    /(?:boards|job-boards)\.greenhouse\.io\/([^/?#]+)\/jobs\/(\d+)/i
  );
  if (ghMatch) {
    try {
      const apiRes = await fetch(
        `https://boards-api.greenhouse.io/v1/boards/${ghMatch[1]}/jobs/${ghMatch[2]}`,
        { signal: AbortSignal.timeout(4500), cache: "no-store" }
      );
      if (apiRes.status === 404 || apiRes.status === 410) return "dead";
      if (apiRes.ok) return "verified";
    } catch {
      // Fall through to HTML check
    }
  }

  const leverMatch = rawUrl.match(/jobs\.lever\.co\/([^/?#]+)\/([a-f0-9-]{8,})/i);
  if (leverMatch) {
    try {
      const apiRes = await fetch(
        `https://api.lever.co/v0/postings/${leverMatch[1]}/${leverMatch[2]}`,
        { signal: AbortSignal.timeout(4500), cache: "no-store" }
      );
      if (apiRes.status === 404 || apiRes.status === 410) return "dead";
      if (apiRes.ok) return "verified";
    } catch {
      // Fall through to HTML check
    }
  }

  // Known auth/anti-bot-walled domains: preserve without false-deleting
  if (BOT_GATE_DOMAINS_RE.test(host)) {
    return "unverified_auth";
  }

  try {
    const res = await fetch(rawUrl, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/json",
      },
    });

    if (res.status === 404 || res.status === 410) {
      return "dead";
    }
    if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 999) {
      return "unverified_auth";
    }

    if (res.url) {
      const finalPath = new URL(res.url).pathname.toLowerCase();
      if (/\/(404|not-found|page-not-found)\/?$/.test(finalPath)) {
        return "dead";
      }
    }

    const snippet = await readSnippetLower(res);
    if (SOFT_404_RE.test(snippet)) {
      return "dead";
    }

    // Ashby SPA check: detect closed/not-found JSON flag in window.__appData
    if (host.includes("ashbyhq.com") && snippet.includes('"jobposting":null')) {
      return "dead";
    }

    return res.ok ? "verified" : "unverified_auth";
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("enotfound") || msg.includes("getaddrinfo")) {
      return "dead";
    }
    return "unverified_auth";
  }
}

export async function verifyAndFilterJobs(
  items: JobFeedItem[],
  concurrency = 8
): Promise<{ alive: JobFeedItem[]; droppedCount: number }> {
  if (items.length === 0) return { alive: [], droppedCount: 0 };

  const results: Array<{ item: JobFeedItem; status: VerifyResultStatus }> = new Array(
    items.length
  );
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      const item = items[idx];
      // Direct official ATS links fetched straight from boards-api / lever / ashby are fresh in-memory
      const isDirectFreshATS =
        item.source.startsWith("Greenhouse (") ||
        item.source.startsWith("Lever (") ||
        item.source.startsWith("Ashby (");

      if (isDirectFreshATS) {
        results[idx] = { item, status: "verified" };
      } else {
        const status = await verifyPostingUrl(item.url);
        results[idx] = { item, status };
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);

  const alive: JobFeedItem[] = [];
  let droppedCount = 0;
  for (const r of results) {
    if (r.status === "dead") {
      droppedCount++;
      continue;
    }
    alive.push({ ...r.item, linkStatus: r.status });
  }

  return { alive, droppedCount };
}
