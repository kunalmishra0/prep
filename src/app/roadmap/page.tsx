"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { ROADMAP_PILLARS, ROADMAP_TOPICS } from "@/data/roadmap-data";
import { ItemStatus, RoadmapPillar } from "@/types/prep";
import { SM2Grader, SM2StatusPill } from "@/components/SM2Badge";

export default function RoadmapPage() {
  const { progressMap, updateItemProgress, gradeSM2 } = usePrep();
  const [activePillar, setActivePillar] = useState<RoadmapPillar | "All">("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visiblePillars = useMemo(
    () => (activePillar === "All" ? ROADMAP_PILLARS : [activePillar]),
    [activePillar]
  );

  const totalDone = useMemo(
    () => ROADMAP_TOPICS.filter((t) => progressMap[t.id]?.status === "done").length,
    [progressMap]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Interview &amp; Project Roadmap</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Topicwise breakdown for AI/ML, Full-Stack/Backend, Modern AI Tooling &amp; MCP, QueryGuard, CS Core, and FDE.
          </p>
        </div>
        <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs self-start sm:self-auto">
          {totalDone} / {ROADMAP_TOPICS.length} topics done
        </span>
      </div>

      {/* Pillar Tabs */}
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

      {/* Pillar Sections */}
      <div className="space-y-6">
        {visiblePillars.map((pillar) => {
          const topics = ROADMAP_TOPICS.filter((t) => t.pillar === pillar);
          const done = topics.filter((t) => progressMap[t.id]?.status === "done").length;

          return (
            <section key={pillar} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">{pillar}</h2>
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {done} / {topics.length}
                </span>
              </div>

              <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
                {topics.map((topic) => {
                  const prog = progressMap[topic.id];
                  const status = prog?.status || "todo";
                  const expanded = expandedId === topic.id;

                  return (
                    <div key={topic.id} className="p-3.5 hover:bg-[var(--bg-subtle)]/60">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <select
                            value={status}
                            onChange={(e) =>
                              updateItemProgress(topic.id, "roadmap", {
                                status: e.target.value as ItemStatus,
                              })
                            }
                            className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-[11px] shrink-0 mt-0.5"
                          >
                            <option value="todo">Todo</option>
                            <option value="in_progress">Doing</option>
                            <option value="revisit">Revisit</option>
                            <option value="done">Done</option>
                          </select>

                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setExpandedId(expanded ? null : topic.id)}
                              className="flex items-center gap-1 text-left text-sm font-medium hover:underline cursor-pointer"
                            >
                              {expanded ? (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                              )}
                              <span
                                className={
                                  status === "done" ? "line-through text-[var(--text-muted)]" : ""
                                }
                              >
                                {topic.title}
                              </span>
                            </button>
                            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                              {topic.summary}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                          <span className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                            {topic.phase} · {topic.estMinutes}m
                          </span>
                          <a
                            href={topic.resourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-medium underline"
                          >
                            {topic.resourceTitle} <ExternalLink className="w-3 h-3" />
                          </a>
                          {topic.secondaryUrl && (
                            <a
                              href={topic.secondaryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[var(--text-muted)] underline hover:text-[var(--text)]"
                            >
                              {topic.secondaryTitle} <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <SM2StatusPill progress={prog} />
                        </div>
                      </div>

                      {expanded && (
                        <div className="mt-3 pt-3 border-t border-[var(--border)] space-y-2.5">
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
                              updateItemProgress(topic.id, "roadmap", { notes: e.target.value })
                            }
                            placeholder="Write phone-readable takeaway notes or interview talking points..."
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
