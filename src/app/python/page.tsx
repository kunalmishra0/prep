"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink, Search } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { PYTHON_EXERCISES, PYTHON_LEVELS } from "@/data/python-sheet";
import { ItemStatus } from "@/types/prep";
import { SM2Grader, SM2StatusPill } from "@/components/SM2Badge";
import { ProgressRing } from "@/components/ProgressRing";
import { getItemStatusSelectClasses } from "@/lib/statusStyles";

export default function PythonPage() {
  const { progressMap, updateItemProgress, gradeSM2 } = usePrep();
  const [levelFilter, setLevelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return PYTHON_EXERCISES.filter((ex) => {
      const status = progressMap[ex.id]?.status || "todo";
      if (levelFilter !== "all" && ex.level !== levelFilter) return false;
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (
        search &&
        !`${ex.title} ${ex.module} ${ex.summary}`.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [levelFilter, statusFilter, search, progressMap]);

  const doneCount = useMemo(
    () => PYTHON_EXERCISES.filter((ex) => progressMap[ex.id]?.status === "done").length,
    [progressMap]
  );

  // Group cleanly by Module preserving curriculum order
  const modules = useMemo(() => {
    const groups: Array<{ module: string; items: typeof PYTHON_EXERCISES }> = [];
    const idxMap = new Map<string, number>();
    for (const ex of filtered) {
      if (!idxMap.has(ex.module)) {
        idxMap.set(ex.module, groups.length);
        groups.push({ module: ex.module, items: [] });
      }
      groups[idxMap.get(ex.module)!].items.push(ex);
    }
    return groups;
  }, [filtered]);

  function getLevelPillClass(level: string) {
    if (level === "Foundation") {
      return "border-emerald-700/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
    }
    if (level === "Intermediate") {
      return "border-amber-700/25 bg-amber-500/10 text-amber-800 dark:text-amber-300";
    }
    return "border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Python Mastery Sheet</h1>
        <ProgressRing
          value={doneCount}
          max={PYTHON_EXERCISES.length}
          label="Completed"
          tone="amber"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search drill or concept..."
            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[var(--text)]"
          />
        </div>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Levels ({PYTHON_EXERCISES.length})</option>
          {PYTHON_LEVELS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Status</option>
          <option value="todo">Todo</option>
          <option value="in_progress">In Progress</option>
          <option value="revisit">Revisit</option>
          <option value="done">Done</option>
        </select>
      </div>

      {/* Grouped Problem Blocks */}
      <div className="space-y-5">
        {modules.map(({ module, items }) => {
          const modDone = items.filter((i) => progressMap[i.id]?.status === "done").length;

          return (
            <section key={module} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {module}
                </h2>
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {modDone}/{items.length}
                </span>
              </div>

              <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
                {items.map((ex) => {
                  const prog = progressMap[ex.id];
                  const status = prog?.status || "todo";
                  const expanded = expandedId === ex.id;

                  return (
                    <div
                      key={ex.id}
                      onClick={() => setExpandedId(expanded ? null : ex.id)}
                      className="p-3.5 hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div onClick={(e) => e.stopPropagation()}>
                            <select
                              value={status}
                              onChange={(e) =>
                                updateItemProgress(ex.id, "python", {
                                  status: e.target.value as ItemStatus,
                                })
                              }
                              className={`rounded border px-1.5 py-1 text-[11px] font-medium cursor-pointer shrink-0 ${getItemStatusSelectClasses(
                                status
                              )}`}
                            >
                              <option value="todo">Todo</option>
                              <option value="in_progress">In Progress</option>
                              <option value="revisit">Revisit</option>
                              <option value="done">Done</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5 min-w-0">
                            {expanded ? (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                            )}
                            <span
                              className={`text-sm font-medium truncate ${
                                status === "done" ? "line-through text-[var(--text-muted)]" : ""
                              }`}
                            >
                              {ex.title}
                            </span>
                          </div>
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-2 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${getLevelPillClass(
                              ex.level
                            )}`}
                          >
                            {ex.level}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {ex.estMinutes}m
                          </span>
                          <SM2StatusPill progress={prog} />
                          <a
                            href={ex.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--bg-muted)]"
                          >
                            {ex.platform === "Custom Task" ? "Docs" : ex.platform}{" "}
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                          {ex.altUrl && ex.altTitle && (
                            <a
                              href={ex.altUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                            >
                              Alt <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      {expanded && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-3 pt-3 border-t border-[var(--border)] space-y-3 text-xs cursor-default"
                        >
                          <p className="text-[var(--text)] leading-relaxed">{ex.summary}</p>

                          {ex.customPrompt && (
                            <div className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-3 space-y-2">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                Custom Build Spec
                              </p>
                              <p className="text-xs leading-relaxed">{ex.customPrompt}</p>
                              {ex.acceptanceChecks && ex.acceptanceChecks.length > 0 && (
                                <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--text-muted)]">
                                  {ex.acceptanceChecks.map((chk) => (
                                    <li key={chk}>{chk}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}

                          {ex.referenceUrl && (
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Reference:{" "}
                              <a
                                href={ex.referenceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:text-[var(--text)]"
                              >
                                {ex.referenceUrl}
                              </a>
                            </p>
                          )}

                          <SM2Grader
                            itemId={ex.id}
                            kind="python"
                            progress={prog}
                            onGrade={(q) => gradeSM2(ex.id, "python", q)}
                          />

                          <textarea
                            rows={2}
                            defaultValue={prog?.notes || ""}
                            onBlur={(e) =>
                              updateItemProgress(ex.id, "python", { notes: e.target.value })
                            }
                            placeholder="Key takeaways or Python gotchas..."
                            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 text-xs outline-none focus:border-[var(--text)]"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
