"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Briefcase,
  CalendarDays,
  CheckSquare,
  Code2,
  Map,
  Moon,
  Pause,
  Play,
  Settings,
  Sun,
  Terminal,
} from "lucide-react";
import { formatStopwatchDuration, usePrep } from "@/context/PrepContext";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: CheckSquare },
  { href: "/progress", label: "Progress", icon: CalendarDays },
  { href: "/dsa", label: "DSA Sheet", icon: Code2 },
  { href: "/python", label: "Python", icon: Terminal },
  { href: "/roadmap", label: "Roadmap", icon: Map },
  { href: "/resources", label: "Bookmarks", icon: Bookmark },
  { href: "/applications", label: "Applications", icon: Briefcase },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    theme,
    toggleTheme,
    dbConnected,
    stopwatch,
    stopwatchElapsedMs,
    startStopwatch,
    pauseStopwatch,
  } = usePrep();

  const hasTimerActivity = stopwatch.running || stopwatchElapsedMs > 0;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-56 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-5 justify-between">
        <div className="space-y-6">
          <div className="px-2.5 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold tracking-tight">Prep HQ</p>
              <p className="text-[11px] text-[var(--text-muted)]">AI/ML · SDE · FDE</p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-md border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>

          <nav className="space-y-0.5" aria-label="Sidebar navigation">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--bg-muted)] text-[var(--text)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--bg-muted)]/60 hover:text-[var(--text)]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 px-2">
          {/* Persistent Compact Stopwatch Dock */}
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Timer · {stopwatch.track}
              </span>
              <button
                type="button"
                onClick={stopwatch.running ? pauseStopwatch : startStopwatch}
                aria-label={stopwatch.running ? "Pause timer" : "Start timer"}
                className="rounded border border-[var(--border)] p-1 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                {stopwatch.running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-semibold tabular-nums">
                {formatStopwatchDuration(stopwatchElapsedMs)}
              </span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  stopwatch.running
                    ? "bg-emerald-600 dark:bg-emerald-400 animate-pulse"
                    : hasTimerActivity
                      ? "bg-amber-500"
                      : "bg-zinc-400"
                }`}
              />
            </div>
          </div>

          <Link
            href="/settings"
            className="flex items-center justify-between rounded-md border border-[var(--border)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <span>Storage</span>
            <span className="inline-flex items-center gap-1 font-mono">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  dbConnected ? "bg-emerald-600 dark:bg-emerald-400" : "bg-amber-500"
                }`}
              />
              {dbConnected ? "Supabase" : "Local"}
            </span>
          </Link>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-semibold">Prep HQ</span>
          {hasTimerActivity && (
            <button
              type="button"
              onClick={stopwatch.running ? pauseStopwatch : startStopwatch}
              className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums"
            >
              {stopwatch.running ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              {formatStopwatchDuration(stopwatchElapsedMs)}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              dbConnected ? "bg-emerald-600 dark:bg-emerald-400" : "bg-amber-500"
            }`}
            title={dbConnected ? "Supabase connected" : "Local cache mode"}
          />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-md border border-[var(--border)] p-1.5 text-[var(--text-muted)]"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-56 pb-20 md:pb-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-8">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border)] bg-[var(--bg)] flex justify-between overflow-x-auto gap-1 py-1.5 px-2"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded text-[10px] min-w-[48px] shrink-0 ${
                active ? "text-[var(--text)] font-semibold" : "text-[var(--text-muted)]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
