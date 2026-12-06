"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { RESOURCE_CATEGORIES } from "@/data/resources-data";
import { ResourceItem } from "@/types/prep";
import { getResourceStatusClasses } from "@/lib/statusStyles";

export default function ResourcesPage() {
  const { resources, addResource, updateResourceStatus, deleteResource } = usePrep();

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<string>(RESOURCE_CATEGORIES[0]);
  const [why, setWhy] = useState("");

  const categories = useMemo(() => {
    const present = Array.from(new Set(resources.map((r) => r.category)));
    const ordered: string[] = [...RESOURCE_CATEGORIES].filter((c) => present.includes(c));
    for (const c of present) {
      if (!ordered.includes(c)) ordered.push(c);
    }
    return ordered;
  }, [resources]);

  const filtered = useMemo(() => {
    return resources.filter((r) => {
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (
        search &&
        !`${r.title} ${r.category} ${r.why}`.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [resources, categoryFilter, search]);

  const grouped = useMemo(() => {
    const groups: Array<{ category: string; items: ResourceItem[] }> = [];
    const map = new Map<string, number>();
    for (const item of filtered) {
      const cat = item.category || "Workspace & Utilities";
      if (!map.has(cat)) {
        map.set(cat, groups.length);
        groups.push({ category: cat, items: [] });
      }
      groups[map.get(cat)!].items.push(item);
    }
    return groups;
  }, [filtered]);

  function inferTrackFromCategory(cat: string): ResourceItem["track"] {
    if (cat.includes("DSA")) return "DSA";
    if (cat.includes("Python")) return "Python";
    if (cat.includes("AI/ML")) return "AI/ML";
    if (cat.includes("Backend") || cat.includes("Design")) return "SWE";
    if (cat.includes("Jobs") || cat.includes("Resume")) return "Jobs";
    return "Shared";
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    await addResource({
      title: title.trim(),
      url: url.trim(),
      tier: "A",
      track: inferTrackFromCategory(category),
      category: category.trim() || "Workspace & Utilities",
      why: why.trim(),
    });
    setTitle("");
    setUrl("");
    setWhy("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Bookmarks &amp; Resources</h1>
        <span className="font-mono text-xs text-[var(--text-muted)]">
          {resources.length} saved links
        </span>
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
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Categories ({resources.length})</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Grouped by Use */}
      <div className="space-y-6">
        {grouped.map(({ category: groupName, items }) => (
          <section key={groupName} className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {groupName}
              </h2>
              <span className="font-mono text-xs text-[var(--text-muted)]">{items.length}</span>
            </div>

            <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
              {items.map((res) => (
                <div
                  key={res.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/60"
                >
                  <div className="min-w-0 space-y-0.5">
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium hover:underline inline-flex items-center gap-1"
                    >
                      {res.title} <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    {res.why && <p className="text-xs text-[var(--text-muted)]">{res.why}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={res.status}
                      onChange={(e) =>
                        updateResourceStatus(res.id, e.target.value as ResourceItem["status"])
                      }
                      className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${getResourceStatusClasses(
                        res.status
                      )}`}
                    >
                      <option value="To Start">To Start</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => deleteResource(res.id)}
                      title="Remove bookmark permanently"
                      aria-label={`Remove ${res.title}`}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--text-muted)] hover:border-rose-700/40 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Add Custom Bookmark */}
      <form
        onSubmit={handleAdd}
        className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3"
      >
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Add Bookmark
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
          >
            {RESOURCE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Notes / what it is used for..."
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
