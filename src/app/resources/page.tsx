"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { ResourceItem } from "@/types/prep";

export default function ResourcesPage() {
  const { resources, addResource, updateResourceStatus, deleteResource } = usePrep();

  const [tierFilter, setTierFilter] = useState("all");
  const [trackFilter, setTrackFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [tier, setTier] = useState<ResourceItem["tier"]>("A");
  const [track, setTrack] = useState<ResourceItem["track"]>("Shared");
  const [category, setCategory] = useState("");
  const [why, setWhy] = useState("");

  const filtered = useMemo(() => {
    return resources.filter((r) => {
      if (tierFilter !== "all" && r.tier !== tierFilter) return false;
      if (trackFilter !== "all" && r.track !== trackFilter) return false;
      if (
        search &&
        !`${r.title} ${r.category} ${r.why}`.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [resources, tierFilter, trackFilter, search]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    await addResource({
      title: title.trim(),
      url: url.trim(),
      tier,
      track,
      category: category.trim() || "Reference",
      why: why.trim(),
    });
    setTitle("");
    setUrl("");
    setCategory("");
    setWhy("");
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Ranked Bookmarks &amp; Resources</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Audited from both your browser bookmarks + higher-ROI free alternatives. Focus on Tier S &amp; A until March 5.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bookmarks..."
            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[var(--text)]"
          />
        </div>
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Tiers</option>
          <option value="S">Tier S (Core Anchors)</option>
          <option value="A">Tier A (High ROI)</option>
          <option value="B">Tier B (Reference)</option>
          <option value="Pause">Paused (Low ROI right now)</option>
        </select>
        <select
          value={trackFilter}
          onChange={(e) => setTrackFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Tracks</option>
          <option value="Shared">Shared</option>
          <option value="DSA">DSA</option>
          <option value="Python">Python</option>
          <option value="AI/ML">AI/ML</option>
          <option value="SWE">SWE</option>
          <option value="FDE">FDE</option>
          <option value="Jobs">Jobs</option>
        </select>
      </div>

      {/* Resource List */}
      <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
        {filtered.map((res) => (
          <div
            key={res.id}
            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/60"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    res.tier === "S"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : res.tier === "A"
                        ? "bg-[var(--bg-muted)] text-[var(--text)]"
                        : res.tier === "B"
                          ? "border border-[var(--border)] text-[var(--text-muted)]"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  Tier {res.tier}
                </span>
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium hover:underline inline-flex items-center gap-1"
                >
                  {res.title} <ExternalLink className="w-3 h-3" />
                </a>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {res.track} · {res.category}
                </span>
              </div>
              {res.why && <p className="text-xs text-[var(--text-muted)]">{res.why}</p>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={res.status}
                onChange={(e) =>
                  updateResourceStatus(res.id, e.target.value as ResourceItem["status"])
                }
                className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[11px]"
              >
                <option value="To Start">To Start</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
              <button
                type="button"
                onClick={() => deleteResource(res.id)}
                title="Remove"
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Custom Resource */}
      <form
        onSubmit={handleAdd}
        className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3"
      >
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Add Resource
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            required
            className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
          />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            required
            className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
          />
          <div className="flex gap-2">
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as ResourceItem["tier"])}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
            >
              <option value="S">Tier S</option>
              <option value="A">Tier A</option>
              <option value="B">Tier B</option>
              <option value="Pause">Pause</option>
            </select>
            <select
              value={track}
              onChange={(e) => setTrack(e.target.value as ResourceItem["track"])}
              className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
            >
              <option value="Shared">Shared</option>
              <option value="DSA">DSA</option>
              <option value="Python">Python</option>
              <option value="AI/ML">AI/ML</option>
              <option value="SWE">SWE</option>
              <option value="FDE">FDE</option>
              <option value="Jobs">Jobs</option>
            </select>
          </div>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (e.g., Docs, Repo)"
            className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Why this resource matters..."
            className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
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
  );
}
