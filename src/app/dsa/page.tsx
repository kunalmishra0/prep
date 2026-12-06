"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink, Search } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { DSA_PATTERNS, DSA_PROBLEMS, PYTHON_OA_CHEATSHEET } from "@/data/dsa-sheet";
import { ItemStatus } from "@/types/prep";
import { SM2Grader, SM2StatusPill } from "@/components/SM2Badge";
import { getTodayISO, isDueForReview } from "@/lib/sm2";

export default function DSAPage() {
  const { progressMap, updateItemProgress, gradeSM2 } = usePrep();

  const [search, setSearch] = useState("");
  const [patternFilter, setPatternFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCheatSheet, setShowCheatSheet] = useState(false);

  const today = getTodayISO();

  const filtered = useMemo(() => {
    return DSA_PROBLEMS.filter((p) => {
      const prog = progressMap[p.id];
      const st = prog?.status || "todo";
      if (patternFilter !== "all" && p.pattern !== patternFilter) return false;
      if (phaseFilter !== "all" && p.phase !== phaseFilter) return false;
      if (statusFilter === "due" && !isDueForReview(prog?.next_review_at, today)) return false;
      if (statusFilter !== "all" && statusFilter !== "due" && st !== statusFilter) return false;
      if (search && !`${p.title} ${p.pattern}`.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [progressMap, patternFilter, phaseFilter, statusFilter, search, today]);

  const solvedCount = useMemo(
    () => DSA_PROBLEMS.filter((p) => progressMap[p.id]?.status === "done").length,
    [progressMap]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">DSA Sheet (Python)</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {DSA_PROBLEMS.length} high-ROI problems synthesized from NeetCode, Interview Master 100, Striver A2Z &amp; Sean Prashad.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs">
            {solvedCount} / {DSA_PROBLEMS.length} solved
          </span>
          <button
            type="button"
            onClick={() => setShowCheatSheet((v) => !v)}
            className="rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            {showCheatSheet ? "Hide Python OA Sheet" : "Python OA Cheat Sheet"}
          </button>
        </div>
      </div>

      {/* Collapsible Python OA Survival Cheat Sheet */}
      {showCheatSheet && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3">
          <h2 className="text-sm font-semibold">5 Python OA Survival Habits</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {PYTHON_OA_CHEATSHEET.map((item) => (
              <div key={item.title} className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1.5">
                <p className="text-xs font-semibold">{item.title}</p>
                <pre className="overflow-x-auto rounded bg-[var(--bg-muted)] p-2 text-[11px] font-mono">
                  {item.code}
                </pre>
                <p className="text-[11px] text-[var(--text-muted)]">{item.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search problem or pattern..."
            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[var(--text)]"
          />
        </div>
        <select
          value={patternFilter}
          onChange={(e) => setPatternFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Patterns</option>
          {DSA_PATTERNS.map((pat) => (
            <option key={pat} value={pat}>
              {pat}
            </option>
          ))}
        </select>
        <select
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Phases</option>
          <option value="Dec">Dec (Exam Baseline)</option>
          <option value="Jan">Jan (Startup Wave)</option>
          <option value="Feb">Feb (Full PPO)</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Status</option>
          <option value="due">Due for SM-2 Review</option>
          <option value="todo">Todo</option>
          <option value="in_progress">In Progress</option>
          <option value="revisit">Revisit</option>
          <option value="done">Done</option>
        </select>
      </div>

      {/* Problem Table */}
      <div className="rounded-lg border border-[var(--border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium">Problem</th>
                <th className="py-2.5 px-3 font-medium hidden sm:table-cell">Pattern</th>
                <th className="py-2.5 px-3 font-medium">Diff</th>
                <th className="py-2.5 px-3 font-medium">Links</th>
                <th className="py-2.5 px-3 font-medium hidden md:table-cell">Review (SM-2)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.map((prob) => {
                const prog = progressMap[prob.id];
                const status = prog?.status || "todo";
                const expanded = expandedId === prob.id;

                return (
                  <React.Fragment key={prob.id}>
                    <tr className="hover:bg-[var(--bg-subtle)]/70 transition-colors">
                      <td className="py-2.5 px-3">
                        <select
                          value={status}
                          onChange={(e) =>
                            updateItemProgress(prob.id, "dsa", {
                              status: e.target.value as ItemStatus,
                            })
                          }
                          className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-[11px]"
                        >
                          <option value="todo">Todo</option>
                          <option value="in_progress">Doing</option>
                          <option value="revisit">Revisit</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : prob.id)}
                          className="flex items-center gap-1.5 font-medium text-left hover:underline cursor-pointer"
                        >
                          {expanded ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                          )}
                          <span className={status === "done" ? "line-through text-[var(--text-muted)]" : ""}>
                            {prob.title}
                          </span>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--text-muted)] hidden sm:table-cell">
                        {prob.pattern}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            prob.difficulty === "Easy"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : prob.difficulty === "Medium"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-red-500/15 text-red-700 dark:text-red-300"
                          }`}
                        >
                          {prob.difficulty}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <a
                            href={prob.leetcodeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-medium underline hover:opacity-75"
                          >
                            LC <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                          <a
                            href={prob.explanationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[var(--text-muted)] underline hover:text-[var(--text)]"
                          >
                            Guide <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 hidden md:table-cell">
                        <SM2StatusPill progress={prog} />
                      </td>
                    </tr>

                    {expanded && (
                      <tr className="bg-[var(--bg-subtle)]">
                        <td colSpan={6} className="p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <p>
                              <span className="font-semibold">Python Hint:</span>{" "}
                              <code className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[11px]">
                                {prob.pythonTip}
                              </code>
                            </p>
                            <div className="flex gap-1">
                              {prob.sourceSheets.map((s) => (
                                <span
                                  key={s}
                                  className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]"
                                >
                                  {s}
                                </span>
                              ))}
                              <span className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                                {prob.phase}
                              </span>
                            </div>
                          </div>

                          <SM2Grader
                            itemId={prob.id}
                            kind="dsa"
                            progress={prog}
                            onGrade={(q) => gradeSM2(prob.id, "dsa", q)}
                          />

                          <div>
                            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                              Personal Notes / Identification Trigger (saved to DB)
                            </label>
                            <textarea
                              rows={2}
                              defaultValue={prog?.notes || ""}
                              onBlur={(e) =>
                                updateItemProgress(prob.id, "dsa", { notes: e.target.value })
                              }
                              placeholder="Trigger, edge cases, or time/space complexity..."
                              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 text-xs outline-none focus:border-[var(--text)]"
                            />
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
