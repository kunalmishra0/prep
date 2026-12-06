"use client";

import React from "react";
import { ItemProgress } from "@/types/prep";
import { getTodayISO, isDueForReview, SM2_GRADES } from "@/lib/sm2";

interface SM2ControlsProps {
  itemId: string;
  kind: "dsa" | "python" | "roadmap";
  progress?: ItemProgress;
  onGrade: (quality: number) => void;
}

export function SM2StatusPill({ progress }: { progress?: ItemProgress }) {
  if (!progress?.next_review_at) {
    return (
      <span className="inline-flex items-center rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
        No review set
      </span>
    );
  }
  const today = getTodayISO();
  const due = isDueForReview(progress.next_review_at, today);
  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[11px] ${
        due
          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
          : "border border-[var(--border)] text-[var(--text-muted)]"
      }`}
    >
      {due ? "Due today" : `Next: ${progress.next_review_at}`} · {progress.interval_days}d
    </span>
  );
}

export function SM2Grader({ onGrade, progress }: SM2ControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-[var(--text-muted)] mr-1">Recall:</span>
      {SM2_GRADES.map((g) => (
        <button
          key={g.grade}
          type="button"
          title={g.hint}
          onClick={() => onGrade(g.grade)}
          className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
        >
          {g.label}
        </button>
      ))}
      <SM2StatusPill progress={progress} />
    </div>
  );
}
