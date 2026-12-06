"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, CheckCircle2 } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { DSA_PROBLEMS } from "@/data/dsa-sheet";
import { PYTHON_EXERCISES } from "@/data/python-sheet";
import { ROADMAP_TOPICS } from "@/data/roadmap-data";
import { formatDateISO, getTodayISO } from "@/lib/sm2";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface CompletedActivity {
  id: string;
  kind: "DSA" | "Python" | "Roadmap";
  title: string;
  status: string;
}

export default function ProgressPage() {
  const { loaded, studyLogs, progressMap } = usePrep();
  const todayISO = getTodayISO();

  const [viewDate, setViewDate] = useState<Date>(() => {
    const [y, m] = todayISO.split("-").map(Number);
    return new Date(y, m - 1, 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);

  const itemTitleLookup = useMemo(() => {
    const map = new Map<string, { kind: "DSA" | "Python" | "Roadmap"; title: string }>();
    for (const p of DSA_PROBLEMS) map.set(p.id, { kind: "DSA", title: p.title });
    for (const ex of PYTHON_EXERCISES) map.set(ex.id, { kind: "Python", title: ex.title });
    for (const t of ROADMAP_TOPICS) map.set(t.id, { kind: "Roadmap", title: t.title });
    return map;
  }, []);

  // Group logs and completed/reviewed items by YYYY-MM-DD
  const activityByDay = useMemo(() => {
    const minutesMap: Record<string, number> = {};
    const logsMap: Record<string, typeof studyLogs> = {};
    const itemsMap: Record<string, CompletedActivity[]> = {};

    for (const log of studyLogs) {
      const d = log.date.slice(0, 10);
      minutesMap[d] = (minutesMap[d] || 0) + log.minutes;
      if (!logsMap[d]) logsMap[d] = [];
      logsMap[d].push(log);
    }

    for (const prog of Object.values(progressMap)) {
      if (prog.status === "todo" && !prog.last_reviewed_at) continue;
      const dateStr = (prog.last_reviewed_at || prog.updated_at || "").slice(0, 10);
      if (!dateStr) continue;
      const meta = itemTitleLookup.get(prog.item_id);
      if (!itemsMap[dateStr]) itemsMap[dateStr] = [];
      itemsMap[dateStr].push({
        id: prog.item_id,
        kind:
          meta?.kind ||
          (prog.kind === "dsa" ? "DSA" : prog.kind === "python" ? "Python" : "Roadmap"),
        title: meta?.title || prog.item_id,
        status: prog.status,
      });
    }

    return { minutesMap, logsMap, itemsMap };
  }, [studyLogs, progressMap, itemTitleLookup]);

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    // Monday-first grid offset (0 = Mon ... 6 = Sun)
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ dateISO: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateISO: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatDateISO(new Date(year, month, d));
      cells.push({ dateISO: iso, dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateISO: null, dayNum: null });
    }
    return cells;
  }, [viewDate]);

  const monthTitle = useMemo(
    () =>
      viewDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    [viewDate]
  );

  const selectedLogs = activityByDay.logsMap[selectedDate] || [];
  const selectedItems = activityByDay.itemsMap[selectedDate] || [];
  const selectedMinutes = activityByDay.minutesMap[selectedDate] || 0;

  const last7DaysMinutes = useMemo(() => {
    const now = new Date();
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - i);
      const iso = formatDateISO(dt);
      total += activityByDay.minutesMap[iso] || 0;
    }
    return total;
  }, [activityByDay]);

  const activeDaysCount = useMemo(
    () =>
      new Set([
        ...Object.keys(activityByDay.minutesMap),
        ...Object.keys(activityByDay.itemsMap),
      ]).size,
    [activityByDay]
  );

  function shiftMonth(delta: number) {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  if (!loaded) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-56 rounded bg-[var(--bg-muted)]" />
        <div className="h-80 rounded-lg bg-[var(--bg-muted)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Daily Progress Log</h1>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1">
            Last 7d: {(last7DaysMinutes / 60).toFixed(1)}h ({last7DaysMinutes}m)
          </span>
          <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1">
            Active Days: {activeDaysCount}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Monochrome Minimal Monthly Calendar */}
        <section className="lg:col-span-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{monthTitle}</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="rounded border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = todayISO.split("-").map(Number);
                  setViewDate(new Date(y, m - 1, 1));
                  setSelectedDate(todayISO);
                }}
                className="rounded border border-[var(--border)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="rounded border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-mono text-[var(--text-muted)]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateISO || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="h-16 rounded-md bg-transparent" />;
              }

              const mins = activityByDay.minutesMap[cell.dateISO] || 0;
              const itemsCount = (activityByDay.itemsMap[cell.dateISO] || []).length;
              const isSelected = selectedDate === cell.dateISO;
              const isToday = todayISO === cell.dateISO;

              // Minimal monochrome density fill (no colors, strictly zinc steps)
              const densityClass =
                mins >= 180 || itemsCount >= 5
                  ? "bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950"
                  : mins >= 60 || itemsCount >= 2
                    ? "bg-zinc-300/70 text-[var(--text)] dark:bg-zinc-700/70"
                    : mins > 0 || itemsCount > 0
                      ? "bg-zinc-100 text-[var(--text)] dark:bg-zinc-800/70"
                      : "bg-[var(--bg-subtle)] text-[var(--text)]";

              return (
                <button
                  key={cell.dateISO}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateISO!)}
                  className={`h-16 rounded-md border p-1.5 flex flex-col justify-between text-left transition-all cursor-pointer ${densityClass} ${
                    isSelected
                      ? "ring-2 ring-[var(--text)] border-[var(--text)]"
                      : isToday
                        ? "border-zinc-500"
                        : "border-[var(--border)] hover:border-zinc-400 dark:hover:border-zinc-500"
                  }`}
                >
                  <span className="font-mono text-[11px] font-semibold">{cell.dayNum}</span>
                  {(mins > 0 || itemsCount > 0) && (
                    <div className="flex flex-col font-mono text-[9px] leading-tight opacity-85">
                      {mins > 0 && <span>{mins}m</span>}
                      {itemsCount > 0 && <span>{itemsCount} items</span>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Breakdown */}
        <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <p className="font-mono text-xs text-[var(--text-muted)]">{selectedDate}</p>
              <h2 className="text-sm font-semibold mt-0.5">Day Summary</h2>
            </div>
            <span className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs">
              {selectedMinutes}m logged
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Stopwatch Sessions ({selectedLogs.length})
              </h3>
              {selectedLogs.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No timed sessions on this day.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span>{log.track}</span>
                        <span className="font-mono">{log.minutes}m</span>
                      </div>
                      {log.note && (
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{log.note}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Tracked Items ({selectedItems.length})
              </h3>
              {selectedItems.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No problem or topic updates recorded.</p>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                  {selectedItems.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{it.title}</p>
                        <p className="font-mono text-[10px] text-[var(--text-muted)]">{it.kind}</p>
                      </div>
                      <span className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] shrink-0">
                        {it.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
