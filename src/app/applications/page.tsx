"use client";

import React, { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Copy,
  ExternalLink,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { ApplicationItem, JobFeedItem } from "@/types/prep";
import { STARTUP_PORTAL_LINKS } from "@/data/resources-data";
import { GMAIL_APPS_SCRIPT_TEMPLATE } from "@/data/gmail-apps-script";
import { getApplicationStatusClasses } from "@/lib/statusStyles";

export default function ApplicationsPage() {
  const {
    applications,
    jobFeed,
    syncing,
    verifyingJobs,
    syncJobs,
    verifyJobFeed,
    dismissJobFeedItem,
    ingestAlertText,
    addApplication,
    updateApplicationStatus,
    deleteApplication,
  } = usePrep();

  const [tab, setTab] = useState<"feed" | "portals" | "pipeline">("feed");
  const [statusFilter, setStatusFilter] = useState("all");

  // Strict Eligibility Feed filters
  const [feedSearch, setFeedSearch] = useState("");
  const [feedTrackFilter, setFeedTrackFilter] = useState("all");
  const [feedModeFilter, setFeedModeFilter] = useState("all");
  const [feedSourceFilter, setFeedSourceFilter] = useState("all");
  const [hideUnpaid, setHideUnpaid] = useState(true);
  const [hideDiscussions, setHideDiscussions] = useState(true);
  const [onlyVerifiedLinks, setOnlyVerifiedLinks] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  // Portal & Gmail Alert parser state
  const [pasteAlertText, setPasteAlertText] = useState("");
  const [pasteSource, setPasteSource] = useState("Email Alert Paste");
  const [pasteMsg, setPasteMsg] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  // Manual CRM state
  const [company, setCompany] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [track, setTrack] = useState<ApplicationItem["track"]>("AI/ML");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");

  const filteredApps = useMemo(
    () => applications.filter((a) => statusFilter === "all" || a.status === statusFilter),
    [applications, statusFilter]
  );

  const feedSources = useMemo(
    () => Array.from(new Set(jobFeed.map((j) => j.source))),
    [jobFeed]
  );

  const filteredFeed = useMemo(() => {
    return jobFeed.filter((item) => {
      if (hideUnpaid && (item.unpaid || item.tags.includes("Unpaid"))) return false;
      if (hideDiscussions && item.tags.includes("Discussion")) return false;
      if (onlyVerifiedLinks && item.linkStatus === "unverified_auth") return false;
      if (feedSourceFilter !== "all" && item.source !== feedSourceFilter) return false;
      if (feedModeFilter !== "all" && item.workMode !== feedModeFilter) return false;
      if (feedTrackFilter !== "all" && !item.tags.includes(feedTrackFilter)) return false;
      if (
        feedSearch &&
        !`${item.title} ${item.company} ${item.summary} ${item.location}`
          .toLowerCase()
          .includes(feedSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [
    jobFeed,
    hideUnpaid,
    hideDiscussions,
    onlyVerifiedLinks,
    feedSourceFilter,
    feedModeFilter,
    feedTrackFilter,
    feedSearch,
  ]);

  async function handleSync() {
    setSyncMsg(null);
    const res = await syncJobs();
    if (res.error) setSyncMsg(res.error);
    else {
      const droppedNote = res.droppedExpired ? ` Removed ${res.droppedExpired} expired/404 links.` : "";
      setSyncMsg(`Synced ${res.total} eligible postings.${droppedNote}`);
    }
  }

  async function handleVerifyFeed() {
    setSyncMsg(null);
    const res = await verifyJobFeed();
    if (res.error) setSyncMsg(res.error);
    else setSyncMsg(`Verified ${res.alive} active links; removed ${res.removed} expired/404 postings.`);
  }

  async function handleIngestPaste(e: React.FormEvent) {
    e.preventDefault();
    if (!pasteAlertText.trim()) return;
    const res = await ingestAlertText(pasteAlertText, pasteSource);
    if (res.error) {
      setPasteMsg(res.error);
    } else if (res.count === 0) {
      setPasteMsg("0 eligible postings found in text (senior, 2026/27-only, or foreign-restricted links were filtered out).");
    } else {
      setPasteMsg(`Added ${res.count} eligible role(s) to Job Feed.`);
      setPasteAlertText("");
      setTab("feed");
    }
  }

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(GMAIL_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  async function handleSaveFromFeed(item: JobFeedItem) {
    const lower = `${item.title} ${item.summary}`.toLowerCase();
    const detectedTrack: ApplicationItem["track"] =
      lower.includes("fde") || lower.includes("forward deployed")
        ? "FDE"
        : lower.includes("ai") || lower.includes("ml") || lower.includes("llm")
          ? "AI/ML"
          : "SWE";

    await addApplication({
      company: item.company,
      role_title: item.title,
      track: detectedTrack,
      source: item.source,
      url: item.url,
      status: "Wishlist",
      notes: item.summary.slice(0, 140),
      applied_at: null,
    });
    setTab("pipeline");
  }

  async function handleAddApp(e: React.FormEvent) {
    e.preventDefault();
    if (!company.trim() || !roleTitle.trim()) return;
    await addApplication({
      company: company.trim(),
      role_title: roleTitle.trim(),
      track,
      source: "Manual",
      url: url.trim(),
      status: "Wishlist",
      notes: notes.trim(),
      applied_at: null,
    });
    setCompany("");
    setRoleTitle("");
    setUrl("");
    setNotes("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border)] pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight">Applications &amp; Jobs</h1>
          <span className="rounded border border-emerald-700/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
            2028 Batch · Interns · India / Global Remote
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab("feed")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium border cursor-pointer ${
              tab === "feed"
                ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-muted)]"
            }`}
          >
            Eligible Feed ({jobFeed.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("portals")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium border cursor-pointer ${
              tab === "portals"
                ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-muted)]"
            }`}
          >
            Portals &amp; Gmail
          </button>
          <button
            type="button"
            onClick={() => setTab("pipeline")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium border cursor-pointer ${
              tab === "pipeline"
                ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-muted)]"
            }`}
          >
            Pipeline ({applications.length})
          </button>
        </div>
      </div>

      {/* TAB 1: Eligible Job Feed */}
      {tab === "feed" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
            <div className="text-xs font-medium">
              Sources: Internscan India, Sarthzk India, Internship Tracker, Remotive Global, Reddit India, HN, 15 Startup ATS Boards &amp; Gmail Alerts
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleVerifyFeed}
                disabled={verifyingJobs || syncing || jobFeed.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)] disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {verifyingJobs ? "Verifying..." : "Verify Links"}
              </button>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || verifyingJobs}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing..." : "Sync Eligible Jobs"}
              </button>
            </div>
          </div>

          {syncMsg && (
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs">
              {syncMsg}
            </div>
          )}

          {/* Eligibility & Track Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={feedSearch}
                onChange={(e) => setFeedSearch(e.target.value)}
                placeholder="Search company, role, location..."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[var(--text)]"
              />
            </div>
            <select
              value={feedTrackFilter}
              onChange={(e) => setFeedTrackFilter(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Tracks</option>
              <option value="AI/ML">AI/ML</option>
              <option value="SWE">SWE / Backend</option>
              <option value="FDE">FDE</option>
            </select>
            <select
              value={feedModeFilter}
              onChange={(e) => setFeedModeFilter(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">India + Global Remote</option>
              <option value="India">India Only</option>
              <option value="Global Remote">Global Remote Only</option>
            </select>
            <select
              value={feedSourceFilter}
              onChange={(e) => setFeedSourceFilter(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Sources</option>
              {feedSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs px-0.5">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hideUnpaid}
                onChange={(e) => setHideUnpaid(e.target.checked)}
              />
              <span>Hide unpaid roles</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hideDiscussions}
                onChange={(e) => setHideDiscussions(e.target.checked)}
              />
              <span>Hide Reddit/HN discussions</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyVerifiedLinks}
                onChange={(e) => setOnlyVerifiedLinks(e.target.checked)}
              />
              <span>Only verified open links</span>
            </label>
            <span className="font-mono text-[11px] text-[var(--text-muted)] ml-auto">
              Showing {filteredFeed.length} roles
            </span>
          </div>

          {filteredFeed.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] p-8 text-center text-xs text-[var(--text-muted)]">
              Click &ldquo;Sync Eligible Jobs&rdquo; above or paste an email alert in Portals &amp; Gmail.
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
              {filteredFeed.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/60"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium hover:underline inline-flex items-center gap-1"
                      >
                        {item.title} <ExternalLink className="w-3 h-3" />
                      </a>
                      {item.workMode && (
                        <span className="rounded border border-emerald-700/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                          {item.workMode}
                        </span>
                      )}
                      {item.linkStatus === "unverified_auth" ? (
                        <span className="rounded border border-amber-700/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                          Login Gate
                        </span>
                      ) : (
                        <span className="rounded border border-emerald-700/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                          Verified
                        </span>
                      )}
                      <span className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {item.source}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.company} · {item.location} · {item.posted_at}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] line-clamp-2">{item.summary}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSaveFromFeed(item)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" /> Save
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissJobFeedItem(item)}
                      title="Remove irrelevant posting permanently"
                      aria-label={`Remove ${item.title}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1.5 text-xs text-[var(--text-muted)] hover:border-rose-700/40 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Startup Portals & Gmail Alert System */}
      {tab === "portals" && (
        <div className="space-y-6">
          {/* 1-Click Filtered Startup Portals */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Filtered Startup &amp; Internship Portals</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {STARTUP_PORTAL_LINKS.map((portal) => (
                <a
                  key={portal.name}
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 hover:bg-[var(--bg-muted)]/60 transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{portal.name}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">{portal.note}</p>
                </a>
              ))}
            </div>
          </section>

          {/* Paste Job Alert / Email Digest */}
          <section className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4" /> Paste Email Alert / Digest Text
              </h2>
              <select
                value={pasteSource}
                onChange={(e) => setPasteSource(e.target.value)}
                className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs"
              >
                <option value="Gmail: LinkedIn">LinkedIn Alert</option>
                <option value="Gmail: Unstop">Unstop Alert</option>
                <option value="Gmail: Wellfound">Wellfound Alert</option>
                <option value="Gmail: Instahyre">Instahyre / Cutshort</option>
                <option value="Email Alert Paste">Other Job Email</option>
              </select>
            </div>

            <form onSubmit={handleIngestPaste} className="space-y-2.5">
              <textarea
                rows={4}
                value={pasteAlertText}
                onChange={(e) => setPasteAlertText(e.target.value)}
                placeholder="Paste raw LinkedIn, Unstop, Wellfound, or Internshala job alert email text (including apply URLs) — only student/2028-eligible India/Global Remote internships will be kept..."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs outline-none focus:border-[var(--text)]"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Filter &amp; Import Eligible Roles
                </button>
                {pasteMsg && <span className="text-xs text-[var(--text-muted)]">{pasteMsg}</span>}
              </div>
            </form>
          </section>

          {/* Automated Gmail Webhook Setup */}
          <section className="rounded-lg border border-[var(--border)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">
                  Automated Gmail Job Alert Webhook (Google Apps Script)
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Reads unread LinkedIn / Unstop / Wellfound / Instahyre / Cutshort / Peerlist / Internshala / YC emails automatically and posts eligible internships to <code className="font-mono">/api/jobs/ingest</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedScript ? "Copied Script" : "Copy Apps Script"}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-[11px] font-mono max-h-64 overflow-y-auto">
              {GMAIL_APPS_SCRIPT_TEMPLATE}
            </pre>
          </section>
        </div>
      )}

      {/* TAB 3: Pipeline CRM */}
      {tab === "pipeline" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Stages ({applications.length})</option>
              <option value="Wishlist">Wishlist</option>
              <option value="Applied">Applied</option>
              <option value="Referral Sent">Referral Sent</option>
              <option value="OA">OA</option>
              <option value="Interview">Interview</option>
              <option value="Offer">Offer</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
            {filteredApps.map((app) => (
              <div
                key={app.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/60"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{app.company}</span>
                    <span className="text-sm text-[var(--text-muted)]">· {app.role_title}</span>
                    <span className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px]">
                      {app.track}
                    </span>
                    {app.url && (
                      <a
                        href={app.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs underline inline-flex items-center gap-0.5"
                      >
                        Link <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                  {app.notes && <p className="text-xs text-[var(--text-muted)]">{app.notes}</p>}
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">
                    Source: {app.source} {app.applied_at ? `· Applied ${app.applied_at}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={app.status}
                    onChange={(e) =>
                      updateApplicationStatus(app.id, e.target.value as ApplicationItem["status"])
                    }
                    className={`rounded border px-2 py-1 text-xs font-medium cursor-pointer ${getApplicationStatusClasses(
                      app.status
                    )}`}
                  >
                    <option value="Wishlist">Wishlist</option>
                    <option value="Applied">Applied</option>
                    <option value="Referral Sent">Referral Sent</option>
                    <option value="OA">OA</option>
                    <option value="Interview">Interview</option>
                    <option value="Offer">Offer</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteApplication(app.id)}
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddApp}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3"
          >
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Add Application
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company"
                required
                className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Role (e.g., AI Engineer Intern)"
                required
                className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
              />
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value as ApplicationItem["track"])}
                className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
              >
                <option value="AI/ML">AI/ML</option>
                <option value="SWE">SWE</option>
                <option value="FDE">FDE</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Application URL"
                className="flex-1 min-w-[180px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Referral / pitch notes..."
                className="flex-1 min-w-[180px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
