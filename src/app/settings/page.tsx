"use client";

import React, { useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { usePrep } from "@/context/PrepContext";
import { ATSWatchTarget } from "@/types/prep";

export default function SettingsPage() {
  const {
    dbConnected,
    calendarConfigured,
    examDates,
    atsWatchlist,
    updateAtsWatchlist,
    exportJSON,
    importJSON,
  } = usePrep();

  const [company, setCompany] = useState("");
  const [provider, setProvider] = useState<ATSWatchTarget["provider"]>("greenhouse");
  const [slug, setSlug] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);

  async function handleAddTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!company.trim() || !slug.trim()) return;
    await updateAtsWatchlist([
      ...atsWatchlist,
      { company: company.trim(), provider, slug: slug.trim().toLowerCase() },
    ]);
    setCompany("");
    setSlug("");
  }

  async function handleRemoveTarget(idx: number) {
    await updateAtsWatchlist(atsWatchlist.filter((_, i) => i !== idx));
  }

  function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const ok = await importJSON(String(reader.result || ""));
      setImportMsg(ok ? "Backup imported." : "Invalid JSON file.");
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Settings &amp; Integrations</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Configure Supabase cloud sync, Google Calendar Service Account, ATS startup watchlist, and backups.
        </p>
      </div>

      {/* Integration Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Supabase Database</h2>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                dbConnected
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
              }`}
            >
              {dbConnected ? "Connected" : "Local Mode"}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Run <code className="font-mono">supabase/schema.sql</code> in your Supabase SQL Editor, then set{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel Environment Variables.
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Google Calendar (Option B)</h2>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                calendarConfigured
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
              }`}
            >
              {calendarConfigured ? "Connected" : "Not Configured"}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Create a Google Cloud Service Account, share your primary + extra calendars (Exams, Holidays, Tasks) with its email, and set{" "}
            <code className="font-mono">GOOGLE_SERVICE_ACCOUNT_EMAIL</code>,{" "}
            <code className="font-mono">GOOGLE_PRIVATE_KEY</code>,{" "}
            <code className="font-mono">GOOGLE_CALENDAR_ID</code>, and comma-separated{" "}
            <code className="font-mono">GOOGLE_READ_CALENDAR_IDS</code>.
          </p>
        </div>
      </div>

      {/* Startup ATS Watchlist */}
      <section className="rounded-lg border border-[var(--border)] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Startup ATS Watchlist (Used by Weekly Job Sync)</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Directly queries public Greenhouse, Lever &amp; Ashby career JSON endpoints with zero anti-bot blocks.
          </p>
        </div>

        <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-md">
          {atsWatchlist.map((t, i) => (
            <div key={`${t.provider}-${t.slug}-${i}`} className="flex items-center justify-between px-3 py-2 text-xs">
              <div>
                <span className="font-medium">{t.company}</span>{" "}
                <span className="font-mono text-[var(--text-muted)]">
                  ({t.provider} · {t.slug})
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveTarget(i)}
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddTarget} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Company name"
            className="flex-1 min-w-[140px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
          />
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as ATSWatchTarget["provider"])}
            className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
          >
            <option value="greenhouse">Greenhouse</option>
            <option value="lever">Lever</option>
            <option value="ashby">Ashby</option>
          </select>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Board slug (e.g., sarvam)"
            className="flex-1 min-w-[140px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-mono"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Watch
          </button>
        </form>
      </section>

      {/* Exam Dates Preview */}
      <section className="rounded-lg border border-[var(--border)] p-4 space-y-2.5">
        <h2 className="text-sm font-semibold">5th Semester Exam Calendar (Auto-Throttles Daily Tasks)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {examDates.map((ex) => (
            <div key={ex.date} className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs">
              <p className="font-mono text-[11px] text-[var(--text-muted)]">{ex.date}</p>
              <p className="font-medium mt-0.5">{ex.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Backup */}
      <section className="rounded-lg border border-[var(--border)] p-4 space-y-3">
        <h2 className="text-sm font-semibold">Data Backup</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportJSON}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import JSON
            <input type="file" accept="application/json" onChange={handleFileImport} hidden />
          </label>
          {importMsg && <span className="text-xs text-[var(--text-muted)]">{importMsg}</span>}
        </div>
      </section>
    </div>
  );
}
