"use client";

import React, { useMemo, useState } from "react";
import { BookmarkPlus, ExternalLink, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { ApplicationItem, JobFeedItem } from "@/types/prep";

export default function ApplicationsPage() {
  const {
    applications,
    jobFeed,
    syncing,
    syncJobs,
    addApplication,
    updateApplicationStatus,
    deleteApplication,
  } = usePrep();

  const [tab, setTab] = useState<"pipeline" | "feed">("pipeline");
  const [statusFilter, setStatusFilter] = useState("all");
  const [feedSearch, setFeedSearch] = useState("");
  const [feedSourceFilter, setFeedSourceFilter] = useState("all");
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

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
      if (feedSourceFilter !== "all" && item.source !== feedSourceFilter) return false;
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
  }, [jobFeed, feedSourceFilter, feedSearch]);

  async function handleSync() {
    setSyncMsg(null);
    const res = await syncJobs();
    if (res.error) setSyncMsg(res.error);
    else setSyncMsg(`Synced ${res.total} fresh postings & discussions.`);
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Applications &amp; Live Job Sync</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Track your Summer 2027 &amp; 6th-sem PPO pipeline and pull weekly postings from GitHub trackers, startup ATS boards, HN &amp; Reddit.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing Feeds..." : "Sync Latest Postings"}
        </button>
      </div>

      {syncMsg && (
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs">
          {syncMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2">
        <button
          type="button"
          onClick={() => setTab("pipeline")}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === "pipeline"
              ? "bg-[var(--bg-muted)] text-[var(--text)]"
              : "text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
        >
          My Pipeline ({applications.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("feed")}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === "feed"
              ? "bg-[var(--bg-muted)] text-[var(--text)]"
              : "text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
        >
          Live Job &amp; Discussion Feed ({jobFeed.length})
        </button>
      </div>

      {tab === "pipeline" ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Stages</option>
              <option value="Wishlist">Wishlist</option>
              <option value="Applied">Applied</option>
              <option value="Referral Sent">Referral Sent</option>
              <option value="OA">OA</option>
              <option value="Interview">Interview</option>
              <option value="Offer">Offer</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div className="rounded-lg border border-[var(--border)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-3 font-medium">Company</th>
                    <th className="py-2.5 px-3 font-medium">Role</th>
                    <th className="py-2.5 px-3 font-medium">Track</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium hidden md:table-cell">Notes</th>
                    <th className="py-2.5 px-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredApps.map((app) => (
                    <tr key={app.id} className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 px-3 font-medium">
                        {app.url ? (
                          <a
                            href={app.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            {app.company} <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          app.company
                        )}
                      </td>
                      <td className="py-2.5 px-3">{app.role_title}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{app.track}</td>
                      <td className="py-2.5 px-3">
                        <select
                          value={app.status}
                          onChange={(e) =>
                            updateApplicationStatus(
                              app.id,
                              e.target.value as ApplicationItem["status"]
                            )
                          }
                          className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-[11px]"
                        >
                          <option value="Wishlist">Wishlist</option>
                          <option value="Applied">Applied</option>
                          <option value="Referral Sent">Referral Sent</option>
                          <option value="OA">OA</option>
                          <option value="Interview">Interview</option>
                          <option value="Offer">Offer</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--text-muted)] hidden md:table-cell max-w-xs truncate">
                        {app.notes || "—"}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => deleteApplication(app.id)}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleAddApp}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3"
          >
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Add Target / Application
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company (e.g., Sarvam AI)"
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
                placeholder="Job posting URL (optional)"
                className="flex-1 min-w-[180px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Referral / pitch notes"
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
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={feedSearch}
                onChange={(e) => setFeedSearch(e.target.value)}
                placeholder="Filter synced postings & threads..."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[var(--text)]"
              />
            </div>
            <select
              value={feedSourceFilter}
              onChange={(e) => setFeedSourceFilter(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Sources</option>
              {feedSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {filteredFeed.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] p-6 text-center space-y-2">
              <p className="text-sm font-medium">No postings synced yet</p>
              <p className="text-xs text-[var(--text-muted)]">
                Click &ldquo;Sync Latest Postings&rdquo; above to pull live roles from GitHub India Tracker, Startup ATS boards (Greenhouse/Lever/Ashby), HN &amp; Reddit.
              </p>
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
                      <span className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {item.source}
                      </span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium hover:underline inline-flex items-center gap-1"
                      >
                        {item.title} <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.company} · {item.location} · {item.posted_at}
                    </p>
                    {item.summary && (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-2">{item.summary}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSaveFromFeed(item)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)] shrink-0 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" /> Save to Pipeline
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
