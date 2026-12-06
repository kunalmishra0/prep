"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { PYTHON_EXERCISES } from "@/data/python-sheet";
import { ItemStatus } from "@/types/prep";
import { SM2Grader, SM2StatusPill } from "@/components/SM2Badge";

export default function PythonPage() {
  const { progressMap, updateItemProgress, gradeSM2 } = usePrep();
  const [levelFilter, setLevelFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return PYTHON_EXERCISES.filter((ex) => {
      if (levelFilter !== "all" && ex.level !== levelFilter) return false;
      if (phaseFilter !== "all" && ex.phase !== phaseFilter) return false;
      return true;
    });
  }, [levelFilter, phaseFilter]);

  const doneCount = useMemo(
    () => PYTHON_EXERCISES.filter((ex) => progressMap[ex.id]?.status === "done").length,
    [progressMap]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Python Mastery Sheet (Post-OOPs)</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Bridge from OOPs to production Python: collections, decorators, generators, Pydantic, async/await, pytest &amp; sqlglot.
          </p>
        </div>
        <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs self-start sm:self-auto">
          {doneCount} / {PYTHON_EXERCISES.length} completed
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Levels</option>
          <option value="Core">Core (OA Weapons)</option>
          <option value="Intermediate">Intermediate (Idioms)</option>
          <option value="Production">Production (FastAPI / Pytest)</option>
        </select>
        <select
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Phases</option>
          <option value="Dec">Dec</option>
          <option value="Jan">Jan</option>
          <option value="Feb">Feb</option>
        </select>
      </div>

      <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
        {filtered.map((ex) => {
          const prog = progressMap[ex.id];
          const status = prog?.status || "todo";
          const expanded = expandedId === ex.id;

          return (
            <div key={ex.id} className="p-3.5 hover:bg-[var(--bg-subtle)]/60 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <select
                    value={status}
                    onChange={(e) =>
                      updateItemProgress(ex.id, "python", { status: e.target.value as ItemStatus })
                    }
                    className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-[11px] shrink-0"
                  >
                    <option value="todo">Todo</option>
                    <option value="in_progress">Doing</option>
                    <option value="revisit">Revisit</option>
                    <option value="done">Done</option>
                  </select>

                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : ex.id)}
                      className="flex items-center gap-1 text-left text-sm font-medium hover:underline cursor-pointer"
                    >
                      {expanded ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <span className={status === "done" ? "line-through text-[var(--text-muted)]" : ""}>
                        {ex.title}
                      </span>
                    </button>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{ex.goal}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                  <span className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                    {ex.platform} · {ex.estMinutes}m
                  </span>
                  <a
                    href={ex.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium underline"
                  >
                    Practice <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={ex.referenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[var(--text-muted)] underline hover:text-[var(--text)]"
                  >
                    Docs <ExternalLink className="w-3 h-3" />
                  </a>
                  <SM2StatusPill progress={prog} />
                </div>
              </div>

              {expanded && (
                <div className="mt-3 pt-3 border-t border-[var(--border)] space-y-2.5">
                  <SM2Grader
                    itemId={ex.id}
                    kind="python"
                    progress={prog}
                    onGrade={(q) => gradeSM2(ex.id, "python", q)}
                  />
                  <textarea
                    rows={2}
                    defaultValue={prog?.notes || ""}
                    onBlur={(e) => updateItemProgress(ex.id, "python", { notes: e.target.value })}
                    placeholder="Key syntax notes, gotchas, or snippets..."
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 text-xs outline-none focus:border-[var(--text)]"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
