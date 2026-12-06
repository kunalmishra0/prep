import { JobFeedItem } from "@/types/prep";

// 1. Role seniority, graduate degree & non-2028 batch exclusions
const EXCLUDE_SENIORITY_RE =
  /\b(senior|sr\.?|staff|principal|lead|manager|director|vp|vice\s*president|head\s+of|architect|distinguished|fellow|sde[- ]?[23]|sde[- ]?(?:ii|iii|iv)|swe[- ]?(?:ii|iii|l[4-7])|mts[- ]?[23]|engineer\s+(?:ii|iii|iv)|level\s+[2-9]|mid[- ]?level|associate\s+director|tech\s+lead|team\s+lead|ph\.?d|doctorate|postdoc|mba\s+intern|executive\s+mba)\b/i;

const EXCLUDE_EXPERIENCE_RE =
  /\b([2-9]|1\d)\s*\+?\s*(?:yrs?|years?)\s*(?:of\s+)?(?:exp|experience|working)?\b|\bmin(?:imum)?\s*[1-9]\+?\s*years\b/i;

const EXCLUDE_OTHER_BATCH_RE =
  /\b(2024|2025|2026|2027)\s*(?:batch|grad(?:uate)?s?|passout|only)\b|\bfull[- ]?time\s+new\s+grad\b/i;

// 2. Eligibility positive signals (Internships + student / 2028-batch / part-time)
const INTERN_OR_STUDENT_RE =
  /\b(intern|internship|summer\s+202[678]|winter\s+202[67]|spring\s+202[78]|co-?op|apprentice|trainee|student|undergrad(?:uate)?|2028\s*(?:batch|grad)|batch\s*2028|part[- ]?time\s+intern)\b/i;

// 3. Target engineering domains (AI/ML, Backend/Full-Stack SDE, FDE)
const TARGET_DOMAIN_RE =
  /\b(software|sde|swe|developer|backend|full[- ]?stack|front[- ]?end|python|ai\b|ml\b|machine\s*learning|deep\s*learning|llm|gen[- ]?ai|generative\s*ai|agent|rag\b|nlp|data\s*scien|data\s*engineer|fde|forward\s*deployed|applied\s*ai|mcp|platform|solutions?\s*engineer|product\s*engineer|research\s*engineer)\b/i;

// Non-target roles inside tech companies (avoid HR/Sales/Marketing/UI-only/Pure QA manual)
const EXCLUDE_NON_DEV_ROLE_RE =
  /\b(hr|human\s+resources|recruiter|talent\s+acquisition|sales|business\s+development|bdm|marketing|seo|social\s+media|content\s+writer|graphic\s+design|ui\/ux\s+designer|video\s+editor|customer\s+support|telecaller|accountant|finance\s+intern|legal\s+intern|operations\s+intern|supply\s+chain)\b/i;

// 4. Geo eligibility checks
const INDIA_LOCATION_RE =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|ncr|noida|gurugram|gurgaon|chennai|kolkata|ahmedabad|jaipur|chandigarh|kochi|indore|remote\s*[-–(/|]*\s*india|india\s*remote|apac|ist\s+timezone)\b/i;

const GLOBAL_REMOTE_RE =
  /\b(worldwide|global\s+remote|remote\s*[-–(/|]*\s*global|anywhere\s+in\s+the\s+world|work\s+from\s+anywhere|async\s+remote|international\s+remote)\b/i;

const FOREIGN_RESTRICTED_RE =
  /\b(us\s*only|united\s+states\s*only|usa\s*only|us\s+citizens?|us\s+work\s+auth(?:orization)?|green\s+card|h1b|opt\/cpt\s+only|canada\s+only|uk\s+only|eu\s+only|europe\s+only|emea\s+only|latam\s+only|us\s+timezones?\s+only|americas?\s+only|only\s+in\s+(?:the\s+)?(?:us|usa|uk|canada|germany|europe)|san\s+francisco|new\s+york|seattle|austin|boston|chicago|los\s+angeles|mountain\s+view|palo\s+alto|menlo\s+park|london|berlin|munich|paris|amsterdam|dublin|zurich|toronto|vancouver|sydney|melbourne|tokyo)\b/i;

const UNPAID_RE = /\b(unpaid|no\s+stipend|without\s+stipend|uncompensated|volunteer)\b/i;

export interface EligibilityDecision {
  eligible: boolean;
  workMode?: "India" | "Global Remote";
  roleType?: "Internship" | "Student / Grad 2028";
  unpaid: boolean;
  reason?: string;
}

export function evaluateKunalEligibility(params: {
  title: string;
  company?: string;
  location?: string;
  summary?: string;
  requireExplicitInternSignal?: boolean;
}): EligibilityDecision {
  const title = params.title || "";
  const location = params.location || "";
  const summary = params.summary || "";
  const fullText = `${title} ${params.company || ""} ${location} ${summary}`;

  const unpaid = UNPAID_RE.test(fullText);

  if (!title.trim()) {
    return { eligible: false, unpaid, reason: "Missing title" };
  }
  if (EXCLUDE_SENIORITY_RE.test(title) || EXCLUDE_EXPERIENCE_RE.test(fullText)) {
    return { eligible: false, unpaid, reason: "Senior or 2+ yrs experience role" };
  }
  if (EXCLUDE_OTHER_BATCH_RE.test(fullText) && !/\b2028\b/i.test(fullText)) {
    return { eligible: false, unpaid, reason: "Non-2028 graduation batch" };
  }
  if (EXCLUDE_NON_DEV_ROLE_RE.test(title) && !TARGET_DOMAIN_RE.test(title)) {
    return { eligible: false, unpaid, reason: "Non-engineering domain" };
  }

  // Must match Internship / Student / 2028-batch criteria
  const requireIntern = params.requireExplicitInternSignal ?? true;
  if (requireIntern && !INTERN_OR_STUDENT_RE.test(`${title} ${summary}`)) {
    return { eligible: false, unpaid, reason: "Not an internship or student/2028 role" };
  }

  // Must match target CS / AI / Software track
  if (!TARGET_DOMAIN_RE.test(`${title} ${summary}`)) {
    return { eligible: false, unpaid, reason: "Outside AI/ML, SDE, Python, FDE scope" };
  }

  // Location check: India OR verified Global Remote accepting Indians
  const locAndText = `${location} ${summary} ${title}`;
  const isIndia = INDIA_LOCATION_RE.test(locAndText);
  const isGlobalRemote = GLOBAL_REMOTE_RE.test(locAndText);
  const hasForeignRestriction = FOREIGN_RESTRICTED_RE.test(`${location} ${summary}`);

  if (isIndia && !(/\b(?:us|uk|eu)\s+only\b/i.test(location))) {
    return {
      eligible: true,
      workMode: "India",
      roleType: /\b2028\b/i.test(fullText) && !/\bintern\b/i.test(title) ? "Student / Grad 2028" : "Internship",
      unpaid,
    };
  }

  if (isGlobalRemote && !hasForeignRestriction) {
    return {
      eligible: true,
      workMode: "Global Remote",
      roleType: /\b2028\b/i.test(fullText) && !/\bintern\b/i.test(title) ? "Student / Grad 2028" : "Internship",
      unpaid,
    };
  }

  // Fallback for "Remote" only when there are zero foreign-only markers and location literally says Remote
  const plainRemote = /^\s*remote\s*$/i.test(location) && !hasForeignRestriction;
  if (plainRemote && GLOBAL_REMOTE_RE.test(summary)) {
    return {
      eligible: true,
      workMode: "Global Remote",
      roleType: "Internship",
      unpaid,
    };
  }

  return { eligible: false, unpaid, reason: "Location outside India / unverified foreign restriction" };
}

export function inferTrackTags(title: string, summary = ""): string[] {
  const text = `${title} ${summary}`.toLowerCase();
  const tags: string[] = [];
  if (/\b(ai|ml|machine learning|llm|genai|rag|nlp|pytorch|data scien|applied ai)\b/.test(text)) {
    tags.push("AI/ML");
  }
  if (/\b(fde|forward deployed|solutions? engineer|customer)\b/.test(text)) {
    tags.push("FDE");
  }
  if (/\b(sde|swe|software|backend|full[- ]?stack|python|api|platform|fastapi)\b/.test(text) || tags.length === 0) {
    tags.push("SWE");
  }
  return tags;
}

export function dedupeJobs(items: JobFeedItem[]): JobFeedItem[] {
  const seen = new Set<string>();
  const out: JobFeedItem[] = [];
  for (const item of items) {
    const key = `${item.company.toLowerCase().trim()}::${item.title.toLowerCase().trim()}::${item.url.split("?")[0]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Parses pasted email digest text or webhook payloads into normalized eligible JobFeedItem records.
 */
export function parseRawJobAlertText(rawText: string, sourceLabel = "Gmail Alert"): JobFeedItem[] {
  const blocks = rawText
    .split(/\n{2,}|(?=https?:\/\/)/)
    .map((b) => b.trim())
    .filter((b) => b.length > 15);

  const urlRe = /https?:\/\/[^\s<>"')\]]+/gi;
  const hasUrlRe = /https?:\/\//i;
  const parsed: JobFeedItem[] = [];
  const today = new Date().toISOString().slice(0, 10);

  // Also scan line-by-line pairs if the email isn't double-newline separated
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const candidates: Array<{ line: string; url: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    const urls = lines[i].match(urlRe);
    if (urls && urls.length > 0) {
      const url = urls[0];
      const titleChunk = lines[i].replace(urlRe, " ").replace(/\s+/g, " ").trim();
      if (titleChunk.length >= 10) {
        candidates.push({ line: titleChunk, url });
      } else {
        const prev = i > 0 && !hasUrlRe.test(lines[i - 1]) ? lines[i - 1] : "";
        const next = i + 1 < lines.length && !hasUrlRe.test(lines[i + 1]) ? lines[i + 1] : "";
        const merged = `${titleChunk} ${prev} ${next}`.replace(/\s+/g, " ").trim();
        candidates.push({ line: merged, url });
      }
    }
  }

  for (const b of blocks) {
    const urls = b.match(urlRe);
    if (urls && urls[0] && !candidates.some((c) => c.url === urls[0])) {
      candidates.push({ line: b.replace(urlRe, " ").trim(), url: urls[0] });
    }
  }

  candidates.forEach((cand, idx) => {
    const cleanLine = cand.line.replace(/\s+/g, " ").trim();
    if (!cleanLine || cleanLine.length < 6) return;

    const decision = evaluateKunalEligibility({
      title: cleanLine,
      location: INDIA_LOCATION_RE.test(cleanLine) ? "India" : "Remote",
      summary: cleanLine,
      requireExplicitInternSignal: true,
    });
    if (!decision.eligible) return;

    const atSplit = cleanLine.split(/\s+at\s+|\s+[-–|]\s+/i);
    const title = (atSplit[0] || cleanLine).slice(0, 90);
    const company = (atSplit[1] || "Startup / Portal").slice(0, 50);

    parsed.push({
      id: `gmail_${Date.now()}_${idx}`,
      title,
      company,
      location: decision.workMode === "India" ? "India" : "Global Remote",
      source: sourceLabel,
      url: cand.url,
      posted_at: today,
      summary: cleanLine.slice(0, 180),
      tags: [...inferTrackTags(cleanLine), decision.roleType || "Internship"],
      workMode: decision.workMode,
      roleType: decision.roleType,
      unpaid: decision.unpaid,
    });
  });

  return dedupeJobs(parsed);
}
