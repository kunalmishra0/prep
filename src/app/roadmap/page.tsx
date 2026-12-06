"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink, Lock } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { ROADMAP_PILLARS, ROADMAP_TOPICS } from "@/data/roadmap-data";
import { ItemStatus, RoadmapPillar } from "@/types/prep";
import { SM2Grader, SM2StatusPill } from "@/components/SM2Badge";
import { ProgressRing } from "@/components/ProgressRing";
import { isPrerequisitesMet } from "@/lib/schedule";
import { getItemStatusSelectClasses } from "@/lib/statusStyles";

export default function RoadmapPage() {
  const { progressMap, updateItemProgress, gradeSM2 } = usePrep();
  const [activePillar, setActivePillar] = useState<RoadmapPillar | "All">("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});

  const visiblePillars = useMemo(
    () => (activePillar === "All" ? ROADMAP_PILLARS : [activePillar]),
    [activePillar]
  );

  const totalDone = useMemo(
    () => ROADMAP_TOPICS.filter((t) => progressMap[t.id]?.status === "done").length,
    [progressMap]
  );

  function toggleModule(key: string) {
    setCollapsedModules((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Interview &amp; Project Roadmap</h1>
        <ProgressRing
          value={totalDone}
          max={ROADMAP_TOPICS.length}
          label="Subtopics Done"
          tone="neutral"
        />
      </div>

      {/* Pillar Tabs & Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActivePillar("All")}
            className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
              activePillar === "All"
                ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            All Pillars
          </button>
          {ROADMAP_PILLARS.map((pillar) => {
            const items = ROADMAP_TOPICS.filter((t) => t.pillar === pillar);
            const done = items.filter((t) => progressMap[t.id]?.status === "done").length;
            return (
              <button
                key={pillar}
                type="button"
                onClick={() => setActivePillar(pillar)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                  activePillar === pillar
                    ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {pillar} ({done}/{items.length})
              </button>
            );
          })}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs"
        >
          <option value="all">All Status</option>
          <option value="todo">Todo</option>
          <option value="in_progress">In Progress</option>
          <option value="revisit">Revisit</option>
          <option value="done">Done</option>
        </select>
      </div>

      {/* Pillar -> Collapsible Modules -> Atomic Subtopics */}
      <div className="space-y-8">
        {visiblePillars.map((pillar) => {
          const allInPillar = ROADMAP_TOPICS.filter((t) => t.pillar === pillar);
          const pillarDone = allInPillar.filter((t) => progressMap[t.id]?.status === "done").length;

          // Preserve module order cleanly
          const modules: Array<{ name: string; topics: typeof ROADMAP_TOPICS }> = [];
          const modIdx = new Map<string, number>();
          for (const topic of allInPillar) {
            const st = progressMap[topic.id]?.status || "todo";
            if (statusFilter !== "all" && st !== statusFilter) continue;
            if (!modIdx.has(topic.module)) {
              modIdx.set(topic.module, modules.length);
              modules.push({ name: topic.module, topics: [] });
            }
            modules[modIdx.get(topic.module)!].topics.push(topic);
          }

          if (modules.length === 0) return null;

          return (
            <section key={pillar} className="space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                <h2 className="text-base font-semibold">{pillar}</h2>
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {pillarDone} / {allInPillar.length}
                </span>
              </div>

              <div className="space-y-3">
                {modules.map(({ name: modName, topics }) => {
                  const modKey = `${pillar}::${modName}`;
                  const isCollapsed = Boolean(collapsedModules[modKey]);
                  const modDone = topics.filter(
                    (t) => progressMap[t.id]?.status === "done"
                  ).length;

                  return (
                    <div
                      key={modKey}
                      className="rounded-lg border border-[var(--border)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleModule(modKey)}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[var(--bg-subtle)] hover:bg-[var(--bg-muted)]/60 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {isCollapsed ? (
                            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          )}
                          <span className="text-xs font-semibold tracking-tight">{modName}</span>
                        </div>
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          {modDone}/{topics.length}
                        </span>
                      </button>

                      {!isCollapsed && (
                        <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                          {topics.map((topic) => {
                            const prog = progressMap[topic.id];
                            const status = prog?.status || "todo";
                            const expanded = expandedId === topic.id;
                            const unlocked = isPrerequisitesMet(topic.prerequisites, progressMap);

                            return (
                              <div
                                key={topic.id}
                                onClick={() => setExpandedId(expanded ? null : topic.id)}
                                className="p-3.5 hover:bg-[var(--bg-subtle)]/60 transition-colors cursor-pointer"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div onClick={(e) => e.stopPropagation()}>
                                      <select
                                        value={status}
                                        onChange={(e) =>
                                          updateItemProgress(topic.id, "roadmap", {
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
                                        className={`text-sm font-medium ${
                                          status === "done"
                                            ? "line-through text-[var(--text-muted)]"
                                            : ""
                                        }`}
                                      >
                                        {topic.title}
                                      </span>
                                      {!unlocked && status === "todo" && (
                                        <span
                                          title="Prerequisites recommended first"
                                          className="inline-flex items-center gap-0.5 rounded border border-amber-700/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-300 shrink-0"
                                        >
                                          <Lock className="w-2.5 h-2.5" /> Prereq
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    className="flex flex-wrap items-center gap-2 shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                      {topic.estMinutes}m
                                    </span>
                                    <SM2StatusPill progress={prog} />
                                    <a
                                      href={topic.resourceUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--bg-muted)]"
                                    >
                                      {topic.resourceTitle.split(":")[0]}{" "}
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                    {topic.altResourceUrl && topic.altResourceTitle && (
                                      <a
                                        href={topic.altResourceUrl}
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
                                    <p className="text-[var(--text)] leading-relaxed">
                                      {topic.summary}
                                    </p>

                                    <div className="flex flex-wrap gap-3 text-[11px]">
                                      <a
                                        href={topic.resourceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 underline font-medium"
                                      >
                                        Primary: {topic.resourceTitle}{" "}
                                        <ExternalLink className="w-2.5 h-2.5" />
                                      </a>
                                      {topic.altResourceUrl && topic.altResourceTitle && (
                                        <a
                                          href={topic.altResourceUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 underline text-[var(--text-muted)] hover:text-[var(--text)]"
                                        >
                                          Alternative: {topic.altResourceTitle}{" "}
                                          <ExternalLink className="w-2.5 h-2.5" />
                                        </a>
                                      )}
                                    </div>

                                    <SM2Grader
                                      itemId={topic.id}
                                      kind="roadmap"
                                      progress={prog}
                                      onGrade={(q) => gradeSM2(topic.id, "roadmap", q)}
                                    />

                                    <textarea
                                      rows={2}
                                      defaultValue={prog?.notes || ""}
                                      onBlur={(e) =>
                                        updateItemProgress(topic.id, "roadmap", {
                                          notes: e.target.value,
                                        })
                                      }
                                      placeholder="Implementation notes, mental model, or open questions..."
                                      className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 text-xs outline-none focus:border-[var(--text)]"
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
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
