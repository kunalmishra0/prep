"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import {
  formatStopwatchDuration,
  MIN_STOPWATCH_MS,
  usePrep,
} from "@/context/PrepContext";
import { DSA_PROBLEMS } from "@/data/dsa-sheet";
import { PYTHON_EXERCISES } from "@/data/python-sheet";
import { ROADMAP_TOPICS } from "@/data/roadmap-data";
import { getScheduleProfile } from "@/lib/schedule";
import { getTodayISO, isDueForReview } from "@/lib/sm2";
import { SM2Grader } from "@/components/SM2Badge";
import { ProgressRing } from "@/components/ProgressRing";
import { DailyTask } from "@/types/prep";

const CHECKPOINTS = [
  { date: "2027-01-04", title: "Exam Exit & OA Baseline", goal: "Python Foundations + Core 35 DSA + CS Core" },
  { date: "2027-02-10", title: "Startup Launch + QueryGuard v1", goal: "75 DSA + Production Python + Live QueryGuard" },
  { date: "2027-03-05", title: "Interview & PPO Ready", goal: "90 DSA + Evals + MCP + 4 Mocks" },
];

function daysUntil(targetISO: string, todayISO: string): number {
  const t = new Date(targetISO).getTime();
  const n = new Date(todayISO).getTime();
  return Math.max(0, Math.ceil((t - n) / 86400000));
}

export default function TodayPage() {
  const {
    loaded,
    dailyTasks,
    progressMap,
    studyLogs,
    dayCapacity,
    calendarConfigured,
    calendarEvents,
    stopwatch,
    stopwatchElapsedMs,
    startStopwatch,
    pauseStopwatch,
    resetStopwatch,
    setStopwatchMeta,
    stopAndSaveStopwatch,
    toggleDailyTask,
    deferDailyTask,
    pullNextTask,
    regenerateTodaysPlan,
    addCustomTask,
    deleteDailyTask,
    gradeSM2,
    autoScheduleToday,
    refreshCalendar,
  } = usePrep();

  const [customTitle, setCustomTitle] = useState("");
  const [customTrack, setCustomTrack] = useState<DailyTask["track"]>("DSA");
  const [customMins, setCustomMins] = useState(30);
  const [calMessage, setCalMessage] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [timerMsg, setTimerMsg] = useState<string | null>(null);

  const today = getTodayISO();

  const todaysTasks = useMemo(
    () => dailyTasks.filter((t) => t.scheduled_date === today),
    [dailyTasks, today]
  );

  const dsaDone = useMemo(
    () => DSA_PROBLEMS.filter((p) => progressMap[p.id]?.status === "done").length,
    [progressMap]
  );
  const pyDone = useMemo(
    () => PYTHON_EXERCISES.filter((p) => progressMap[p.id]?.status === "done").length,
    [progressMap]
  );
  const rmDone = useMemo(
    () => ROADMAP_TOPICS.filter((p) => progressMap[p.id]?.status === "done").length,
    [progressMap]
  );

  const scheduleProfile = useMemo(() => getScheduleProfile(progressMap), [progressMap]);

  const dueItems = useMemo(() => {
    const items: Array<{
      id: string;
      kind: "dsa" | "python" | "roadmap";
      title: string;
      subtitle: string;
      url: string;
    }> = [];

    for (const p of DSA_PROBLEMS) {
      if (isDueForReview(progressMap[p.id]?.next_review_at, today)) {
        items.push({
          id: p.id,
          kind: "dsa",
          title: p.title,
          subtitle: `DSA · ${p.pattern}`,
          url: p.leetcodeUrl,
        });
      }
    }
    for (const ex of PYTHON_EXERCISES) {
      if (isDueForReview(progressMap[ex.id]?.next_review_at, today)) {
        items.push({
          id: ex.id,
          kind: "python",
          title: ex.title,
          subtitle: `Python · ${ex.module}`,
          url: ex.url,
        });
      }
    }
    for (const rm of ROADMAP_TOPICS) {
      if (isDueForReview(progressMap[rm.id]?.next_review_at, today)) {
        items.push({
          id: rm.id,
          kind: "roadmap",
          title: rm.title,
          subtitle: rm.pillar,
          url: rm.resourceUrl,
        });
      }
    }
    return items;
  }, [progressMap, today]);

  const todayLoggedMinutes = useMemo(
    () => studyLogs.filter((l) => l.date === today).reduce((acc, l) => acc + l.minutes, 0),
    [studyLogs, today]
  );

  const canSaveStopwatch = stopwatchElapsedMs >= MIN_STOPWATCH_MS;
  const remainingSecToMin = Math.max(
    0,
    Math.ceil((MIN_STOPWATCH_MS - stopwatchElapsedMs) / 1000)
  );

  async function handleAutoSchedule() {
    setScheduling(true);
    setCalMessage(null);
    const res = await autoScheduleToday();
    setScheduling(false);
    if (res.error) setCalMessage(res.error);
    else setCalMessage(`Scheduled ${res.scheduledCount} block(s) into free slots on Google Calendar.`);
  }

  async function handleAddCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!customTitle.trim()) return;
    await addCustomTask(customTitle.trim(), customTrack, customMins);
    setCustomTitle("");
  }

  async function handleStopAndLog() {
    setTimerMsg(null);
    const res = await stopAndSaveStopwatch();
    if (!res.saved) {
      setTimerMsg(res.error || "Run timer at least 10:00 before saving.");
    } else {
      setTimerMsg(`Logged ${res.minutes}m session.`);
    }
  }

  if (!loaded) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 rounded bg-[var(--bg-muted)]" />
        <div className="h-24 rounded-lg bg-[var(--bg-muted)]" />
        <div className="h-64 rounded-lg bg-[var(--bg-muted)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-4">
        <div>
          <p className="text-xs font-mono text-[var(--text-muted)]">{today}</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">Today</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 font-medium">
              <Clock className="w-3 h-3 text-[var(--text-muted)]" />
              {dayCapacity.label} · {dayCapacity.recommendedMinutes}m
            </span>
            <span className="rounded border border-amber-700/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              Engine: {scheduleProfile.phase}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/progress"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
          >
            Progress Log
          </Link>
          {calendarConfigured ? (
            <button
              type="button"
              onClick={handleAutoSchedule}
              disabled={scheduling}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              {scheduling ? "Scheduling..." : "Auto-Schedule GCal"}
            </button>
          ) : (
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <Calendar className="w-3.5 h-3.5" />
              Connect Google Calendar
            </Link>
          )}
        </div>
      </div>

      {calMessage && (
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text)]">
          {calMessage}
        </div>
      )}

      {/* Progress Ring Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/dsa"
          className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 hover:bg-[var(--bg-muted)]/60 transition-colors"
        >
          <ProgressRing
            value={dsaDone}
            max={DSA_PROBLEMS.length}
            label="DSA Sheet"
            tone="sage"
          />
        </Link>
        <Link
          href="/python"
          className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 hover:bg-[var(--bg-muted)]/60 transition-colors"
        >
          <ProgressRing
            value={pyDone}
            max={PYTHON_EXERCISES.length}
            label="Python Mastery"
            tone="amber"
          />
        </Link>
        <Link
          href="/roadmap"
          className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 hover:bg-[var(--bg-muted)]/60 transition-colors"
        >
          <ProgressRing
            value={rmDone}
            max={ROADMAP_TOPICS.length}
            label="Roadmap"
            tone="neutral"
          />
        </Link>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              SM-2 Due
            </p>
            <p className="font-mono text-2xl font-semibold mt-0.5 tabular-nums">{dueItems.length}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-[var(--text-muted)]">Today Focused</p>
            <p className="font-mono text-sm font-medium mt-0.5">{todayLoggedMinutes}m</p>
          </div>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 cols: Micro-tasks & Spaced Repetition */}
        <div className="lg:col-span-2 space-y-6">
          <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold">Today&apos;s Queue</h2>
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {todaysTasks.reduce((a, t) => a + t.est_minutes, 0)}m planned
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={regenerateTodaysPlan}
                  title="Rebuild uncompleted tasks from updated roadmap & schedule"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Refresh Plan
                </button>
                <button
                  type="button"
                  onClick={pullNextTask}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Pull Next
                </button>
              </div>
            </div>

            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-md">
              {todaysTasks.length === 0 ? (
                <p className="p-4 text-xs text-[var(--text-muted)]">
                  No tasks queued today. Click &ldquo;Pull Next&rdquo; or add a custom item below.
                </p>
              ) : (
                todaysTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleDailyTask(task.id)}
                        aria-label={`Mark ${task.title} done`}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                          task.done
                            ? "border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-zinc-950"
                            : "border-[var(--border)] hover:border-[var(--text-muted)]"
                        }`}
                      >
                        {task.done && <Check className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[13px] ${
                              task.done ? "line-through text-[var(--text-muted)]" : "font-medium"
                            }`}
                          >
                            {task.title}
                          </span>
                          {task.linked_url && (
                            <a
                              href={task.linked_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] underline hover:text-[var(--text)]"
                            >
                              Open <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[var(--text-muted)] font-mono">
                          <span>{task.track}</span>
                          <span>·</span>
                          <span>{task.est_minutes}m</span>
                          {task.calendar_event_id && <span>· GCal synced</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!task.done && (
                        <button
                          type="button"
                          onClick={() => deferDailyTask(task.id)}
                          title="Push to tomorrow"
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)] cursor-pointer"
                        >
                          Tomorrow <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteDailyTask(task.id)}
                        title="Delete task"
                        className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddCustom} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Add custom micro-task..."
                className="flex-1 min-w-[180px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--text)]"
              />
              <select
                value={customTrack}
                onChange={(e) => setCustomTrack(e.target.value as DailyTask["track"])}
                className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
              >
                <option value="DSA">DSA</option>
                <option value="Python">Python</option>
                <option value="AI/ML">AI/ML</option>
                <option value="SWE">SWE</option>
                <option value="FDE">FDE</option>
                <option value="Apps">Apps</option>
              </select>
              <input
                type="number"
                min={10}
                max={180}
                step={5}
                value={customMins}
                onChange={(e) => setCustomMins(Number(e.target.value) || 30)}
                className="w-16 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-mono"
              />
              <button
                type="submit"
                className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] cursor-pointer"
              >
                Add
              </button>
            </form>
          </section>

          {/* Spaced Repetition Review Queue */}
          <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-5 space-y-3">
            <h2 className="text-sm font-semibold">Spaced Repetition Due Today (SM-2)</h2>

            {dueItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-1">No reviews due today.</p>
            ) : (
              <div className="space-y-2.5">
                {dueItems.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          {item.title} <ExternalLink className="w-3 h-3" />
                        </a>
                        <p className="text-[11px] text-[var(--text-muted)]">{item.subtitle}</p>
                      </div>
                    </div>
                    <SM2Grader
                      itemId={item.id}
                      kind={item.kind}
                      progress={progressMap[item.id]}
                      onGrade={(q) => gradeSM2(item.id, item.kind, q)}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Col: Stopwatch Logger, Deadlines, Calendar */}
        <div className="space-y-6">
          {/* Enforced Stopwatch Study Logger (10m min, auto-pauses on reload) */}
          <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Study Stopwatch</h2>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium border ${
                  stopwatch.running
                    ? "border-emerald-700/30 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300"
                    : stopwatchElapsedMs > 0
                      ? "border-amber-700/30 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                      : "border-[var(--border)] text-[var(--text-muted)]"
                }`}
              >
                {stopwatch.running ? "Running" : stopwatchElapsedMs > 0 ? "Paused" : "Ready"}
              </span>
            </div>

            <div className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] py-3 px-4 text-center">
              <p className="font-mono text-3xl font-semibold tracking-tight tabular-nums">
                {formatStopwatchDuration(stopwatchElapsedMs)}
              </p>
              {!canSaveStopwatch && (
                <p className="font-mono text-[10px] text-[var(--text-muted)] mt-1">
                  {stopwatchElapsedMs === 0
                    ? "Minimum 10:00 required to log"
                    : `${formatStopwatchDuration(remainingSecToMin * 1000)} remaining to unlock save`}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <select
                value={stopwatch.track}
                onChange={(e) =>
                  setStopwatchMeta({ track: e.target.value as DailyTask["track"] })
                }
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
              >
                <option value="DSA">DSA</option>
                <option value="Python">Python</option>
                <option value="AI/ML">AI/ML</option>
                <option value="SWE">SWE / Backend</option>
                <option value="FDE">FDE / QueryGuard</option>
                <option value="Apps">Applications</option>
              </select>

              <input
                type="text"
                value={stopwatch.note}
                onChange={(e) => setStopwatchMeta({ note: e.target.value })}
                placeholder="Focus note (what you are solving/building)..."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--text)]"
              />

              <div className="flex gap-2">
                {!stopwatch.running ? (
                  <button
                    type="button"
                    onClick={startStopwatch}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent)] py-1.5 text-xs font-medium text-[var(--accent-fg)] cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {stopwatchElapsedMs > 0 ? "Resume" : "Start"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={pauseStopwatch}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-amber-700/40 bg-amber-500/12 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </button>
                )}

                {stopwatchElapsedMs > 0 && (
                  <button
                    type="button"
                    onClick={resetStopwatch}
                    title="Discard stopwatch"
                    className="rounded-md border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleStopAndLog}
                disabled={!canSaveStopwatch}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-emerald-700/35 bg-emerald-500/15 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Square className="w-3 h-3" />
                Stop &amp; Save Session
              </button>

              {timerMsg && <p className="text-[11px] text-[var(--text-muted)]">{timerMsg}</p>}
            </div>

            {studyLogs.length > 0 && (
              <div className="pt-2 border-t border-[var(--border)] space-y-1.5 max-h-36 overflow-y-auto">
                {studyLogs.slice(0, 4).map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-[11px]">
                    <span className="truncate pr-2 text-[var(--text-muted)]">
                      [{l.track}] {l.note}
                    </span>
                    <span className="font-mono shrink-0">{l.minutes}m</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Deadlines */}
          <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
            <h2 className="text-sm font-semibold">Checkpoints</h2>
            <div className="space-y-2">
              {CHECKPOINTS.map((cp) => (
                <div
                  key={cp.date}
                  className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-2.5"
                >
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>{cp.title}</span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {daysUntil(cp.date, today)}d
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{cp.goal}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Google Calendar Today */}
          <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Google Calendar Today</h2>
              <button
                type="button"
                onClick={refreshCalendar}
                className="text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                title="Refresh calendar"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            {!calendarConfigured ? (
              <p className="text-xs text-[var(--text-muted)]">
                Not connected. Configure keys in{" "}
                <Link href="/settings" className="underline text-[var(--text)]">
                  Settings
                </Link>
                .
              </p>
            ) : calendarEvents.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No events scheduled today.</p>
            ) : (
              <div className="space-y-1.5">
                {calendarEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded border border-[var(--border)] px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate pr-2">{ev.summary}</span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                      {ev.allDay ? "All day" : `${ev.durationMinutes}m`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
