"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  ApplicationItem,
  ATSWatchTarget,
  CalendarEventSummary,
  DailyTask,
  ExamDateEntry,
  ItemProgress,
  ItemStatus,
  JobFeedItem,
  ResourceItem,
  StudyLog,
} from "@/types/prep";
import { INITIAL_ATS_WATCHLIST, INITIAL_EXAM_DATES, INITIAL_RESOURCES } from "@/data/resources-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { addDaysISO, computeSM2, getTodayISO } from "@/lib/sm2";
import { DayCapacity, generateMicroTasksForToday, getDayCapacity } from "@/lib/schedule";

const LOCAL_CACHE_KEY = "prep_hq_cache_v2";
const THEME_KEY = "prep_hq_theme";

interface PrepContextValue {
  loaded: boolean;
  dbConnected: boolean;
  syncing: boolean;
  theme: "light" | "dark";
  toggleTheme: () => void;

  progressMap: Record<string, ItemProgress>;
  dailyTasks: DailyTask[];
  resources: ResourceItem[];
  applications: ApplicationItem[];
  studyLogs: StudyLog[];
  jobFeed: JobFeedItem[];
  examDates: ExamDateEntry[];
  atsWatchlist: ATSWatchTarget[];

  calendarConfigured: boolean;
  calendarEvents: CalendarEventSummary[];
  calendarBusyMinutes: number;
  dayCapacity: DayCapacity;
  streak: number;

  updateItemProgress: (
    itemId: string,
    kind: "dsa" | "python" | "roadmap",
    patch: Partial<ItemProgress>
  ) => Promise<void>;
  gradeSM2: (itemId: string, kind: "dsa" | "python" | "roadmap", quality: number) => Promise<void>;
  toggleDailyTask: (taskId: string) => Promise<void>;
  deferDailyTask: (taskId: string) => Promise<void>;
  pullNextTask: () => Promise<void>;
  addCustomTask: (title: string, track: DailyTask["track"], estMinutes: number) => Promise<void>;
  deleteDailyTask: (taskId: string) => Promise<void>;

  logSession: (track: string, minutes: number, note: string) => Promise<void>;

  addResource: (item: Omit<ResourceItem, "id" | "status" | "is_custom">) => Promise<void>;
  updateResourceStatus: (id: string, status: ResourceItem["status"]) => Promise<void>;
  deleteResource: (id: string) => Promise<void>;

  addApplication: (item: Omit<ApplicationItem, "id">) => Promise<void>;
  updateApplicationStatus: (id: string, status: ApplicationItem["status"]) => Promise<void>;
  deleteApplication: (id: string) => Promise<void>;

  syncJobs: () => Promise<{ total: number; error?: string }>;
  refreshCalendar: () => Promise<void>;
  autoScheduleToday: () => Promise<{ scheduledCount: number; error?: string }>;
  updateAtsWatchlist: (list: ATSWatchTarget[]) => Promise<void>;
  exportJSON: () => void;
  importJSON: (raw: string) => Promise<boolean>;
}

const PrepContext = createContext<PrepContextValue | null>(null);

const DEFAULT_APPLICATIONS: ApplicationItem[] = [
  {
    id: "app-sample-1",
    company: "Composio",
    role_title: "FDE / Software Engineering Intern",
    track: "FDE",
    source: "Watchlist ATS",
    url: "https://jobs.ashbyhq.com/composio",
    status: "Wishlist",
    notes: "Pitch QueryGuard + MCP Server + Python async tooling.",
    applied_at: null,
  },
  {
    id: "app-sample-2",
    company: "DevRev",
    role_title: "MTS / AI Engineering Intern",
    track: "AI/ML",
    source: "Watchlist ATS",
    url: "https://www.devrev.ai/careers",
    status: "Wishlist",
    notes: "Pitch Text-to-SQL QueryGuard + EXPLAIN ANALYZE + AST guardrails.",
    applied_at: null,
  },
];

export function PrepProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [progressMap, setProgressMap] = useState<Record<string, ItemProgress>>({});
  const [dailyTasks, setDailyTasks] = useState<DailyTask[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>(INITIAL_RESOURCES);
  const [applications, setApplications] = useState<ApplicationItem[]>(DEFAULT_APPLICATIONS);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [jobFeed, setJobFeed] = useState<JobFeedItem[]>([]);
  const [examDates, setExamDates] = useState<ExamDateEntry[]>(INITIAL_EXAM_DATES);
  const [atsWatchlist, setAtsWatchlist] = useState<ATSWatchTarget[]>(INITIAL_ATS_WATCHLIST);

  const [calendarConfigured, setCalendarConfigured] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventSummary[]>([]);
  const [calendarBusyMinutes, setCalendarBusyMinutes] = useState(0);

  const dbConnected = isSupabaseConfigured();

  // Theme initialization
  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY) as "light" | "dark" | null;
    const preferred =
      saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(preferred);
    document.documentElement.classList.toggle("dark", preferred === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem(THEME_KEY, next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  // Persist local cache whenever state updates
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(
        LOCAL_CACHE_KEY,
        JSON.stringify({
          progressMap,
          dailyTasks,
          resources,
          applications,
          studyLogs,
          jobFeed,
          examDates,
          atsWatchlist,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [
    loaded,
    progressMap,
    dailyTasks,
    resources,
    applications,
    studyLogs,
    jobFeed,
    examDates,
    atsWatchlist,
  ]);

  const refreshCalendar = useCallback(async () => {
    try {
      const today = getTodayISO();
      const res = await fetch(`/api/calendar/today?date=${today}`);
      if (!res.ok) return;
      const data = await res.json();
      setCalendarConfigured(Boolean(data.configured));
      setCalendarEvents(data.events || []);
      setCalendarBusyMinutes(Number(data.busyMinutes || 0));
    } catch {
      // Non-fatal
    }
  }, []);

  // Initial load from Supabase (or localStorage fallback)
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      let localData: Record<string, unknown> = {};
      try {
        const raw = localStorage.getItem(LOCAL_CACHE_KEY);
        if (raw) localData = JSON.parse(raw);
      } catch {
        localData = {};
      }

      const supabase = getSupabaseClient();
      const today = getTodayISO();

      if (supabase) {
        try {
          const [pRes, dRes, rRes, aRes, sRes, jRes, cfgRes] = await Promise.all([
            supabase.from("item_progress").select("*"),
            supabase.from("daily_tasks").select("*").gte("scheduled_date", addDaysISO(today, -1)),
            supabase.from("resources").select("*"),
            supabase.from("applications").select("*").order("updated_at", { ascending: false }),
            supabase.from("study_logs").select("*").order("created_at", { ascending: false }).limit(60),
            supabase.from("job_feed_cache").select("*").order("fetched_at", { ascending: false }).limit(80),
            supabase.from("user_settings").select("*").eq("id", "default").maybeSingle(),
          ]);

          if (!active) return;

          const pMap: Record<string, ItemProgress> = {};
          for (const row of (pRes.data || []) as ItemProgress[]) {
            pMap[row.item_id] = row;
          }
          setProgressMap(pMap);

          if (rRes.data && rRes.data.length > 0) {
            setResources(rRes.data as ResourceItem[]);
          } else {
            // Seed initial ranked bookmarks once
            await supabase.from("resources").upsert(INITIAL_RESOURCES);
            setResources(INITIAL_RESOURCES);
          }

          if (aRes.data && aRes.data.length > 0) {
            setApplications(aRes.data as ApplicationItem[]);
          } else {
            await supabase.from("applications").upsert(DEFAULT_APPLICATIONS);
            setApplications(DEFAULT_APPLICATIONS);
          }

          setStudyLogs((sRes.data || []) as StudyLog[]);
          setJobFeed((jRes.data || []) as JobFeedItem[]);

          if (cfgRes.data) {
            if (Array.isArray(cfgRes.data.exam_dates) && cfgRes.data.exam_dates.length > 0) {
              setExamDates(cfgRes.data.exam_dates as ExamDateEntry[]);
            }
            if (Array.isArray(cfgRes.data.ats_watch_list) && cfgRes.data.ats_watch_list.length > 0) {
              setAtsWatchlist(cfgRes.data.ats_watch_list as ATSWatchTarget[]);
            }
          } else {
            await supabase.from("user_settings").upsert({
              id: "default",
              exam_dates: INITIAL_EXAM_DATES,
              ats_watch_list: INITIAL_ATS_WATCHLIST,
            });
          }

          const existingDaily = (dRes.data || []) as DailyTask[];
          const todaysTasks = existingDaily.filter((t) => t.scheduled_date === today);
          if (todaysTasks.length === 0) {
            const cap = getDayCapacity(INITIAL_EXAM_DATES, 0, today);
            const generated = generateMicroTasksForToday(pMap, [], cap, today);
            if (generated.length > 0) {
              await supabase.from("daily_tasks").upsert(generated);
            }
            setDailyTasks([...existingDaily, ...generated]);
          } else {
            setDailyTasks(existingDaily);
          }
        } catch {
          // Fallback to localStorage if query fails
          if (localData.progressMap) setProgressMap(localData.progressMap as Record<string, ItemProgress>);
          if (localData.dailyTasks) setDailyTasks(localData.dailyTasks as DailyTask[]);
        }
      } else {
        const pMap = (localData.progressMap as Record<string, ItemProgress>) || {};
        const storedDaily = (localData.dailyTasks as DailyTask[]) || [];
        const storedExams = (localData.examDates as ExamDateEntry[]) || INITIAL_EXAM_DATES;

        setProgressMap(pMap);
        if (localData.resources) setResources(localData.resources as ResourceItem[]);
        if (localData.applications) setApplications(localData.applications as ApplicationItem[]);
        if (localData.studyLogs) setStudyLogs(localData.studyLogs as StudyLog[]);
        if (localData.jobFeed) setJobFeed(localData.jobFeed as JobFeedItem[]);
        setExamDates(storedExams);
        if (localData.atsWatchlist) setAtsWatchlist(localData.atsWatchlist as ATSWatchTarget[]);

        const todaysTasks = storedDaily.filter((t) => t.scheduled_date === today);
        if (todaysTasks.length === 0) {
          const cap = getDayCapacity(storedExams, 0, today);
          const generated = generateMicroTasksForToday(pMap, [], cap, today);
          setDailyTasks([...storedDaily.filter((t) => t.scheduled_date >= addDaysISO(today, -1)), ...generated]);
        } else {
          setDailyTasks(storedDaily);
        }
      }

      if (active) {
        setLoaded(true);
        refreshCalendar();
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [refreshCalendar]);

  const dayCapacity = useMemo(
    () => getDayCapacity(examDates, calendarBusyMinutes, getTodayISO()),
    [examDates, calendarBusyMinutes]
  );

  const streak = useMemo(() => {
    const days = [...new Set(studyLogs.map((l) => l.date))].sort().reverse();
    if (days.length === 0) return 0;
    const today = getTodayISO();
    const yesterday = addDaysISO(today, -1);
    if (days[0] !== today && days[0] !== yesterday) return 0;

    let count = 1;
    for (let i = 1; i < days.length; i++) {
      const expectedPrev = addDaysISO(days[i - 1], -1);
      if (days[i] === expectedPrev) count++;
      else break;
    }
    return count;
  }, [studyLogs]);

  const updateItemProgress = useCallback(
    async (
      itemId: string,
      kind: "dsa" | "python" | "roadmap",
      patch: Partial<ItemProgress>
    ) => {
      let nextRecord: ItemProgress;
      setProgressMap((prev) => {
        const current: ItemProgress = prev[itemId] || {
          item_id: itemId,
          kind,
          status: "todo",
          notes: "",
          repetitions: 0,
          interval_days: 1,
          easiness_factor: 2.5,
          next_review_at: null,
          last_reviewed_at: null,
        };
        nextRecord = { ...current, ...patch, item_id: itemId, kind };
        return { ...prev, [itemId]: nextRecord };
      });

      const supabase = getSupabaseClient();
      if (supabase) {
        // Reconstruct cleanly outside updater
        const current = progressMap[itemId] || {
          item_id: itemId,
          kind,
          status: "todo" as ItemStatus,
          notes: "",
          repetitions: 0,
          interval_days: 1,
          easiness_factor: 2.5,
          next_review_at: null,
          last_reviewed_at: null,
        };
        await supabase.from("item_progress").upsert({
          ...current,
          ...patch,
          item_id: itemId,
          kind,
          updated_at: new Date().toISOString(),
        });
      }
    },
    [progressMap]
  );

  const gradeSM2 = useCallback(
    async (itemId: string, kind: "dsa" | "python" | "roadmap", quality: number) => {
      const current = progressMap[itemId] || {
        item_id: itemId,
        kind,
        status: "todo" as ItemStatus,
        notes: "",
        repetitions: 0,
        interval_days: 1,
        easiness_factor: 2.5,
        next_review_at: null,
        last_reviewed_at: null,
      };
      const sm2 = computeSM2(current, quality);
      await updateItemProgress(itemId, kind, {
        ...sm2,
        last_reviewed_at: new Date().toISOString(),
      });
    },
    [progressMap, updateItemProgress]
  );

  const toggleDailyTask = useCallback(
    async (taskId: string) => {
      const target = dailyTasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextDone = !target.done;
      setDailyTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, done: nextDone } : t)));

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("daily_tasks").update({ done: nextDone }).eq("id", taskId);
      }

      // If task links to an item and was checked off, mark item done & schedule first SM-2 review if unset
      if (nextDone && target.linked_item_id) {
        const kind = target.linked_item_id.startsWith("dsa-")
          ? "dsa"
          : target.linked_item_id.startsWith("py-")
            ? "python"
            : "roadmap";
        const cur = progressMap[target.linked_item_id];
        if (!cur || cur.status !== "done") {
          await updateItemProgress(target.linked_item_id, kind, {
            status: "done",
            next_review_at: cur?.next_review_at || addDaysISO(getTodayISO(), 2),
          });
        }
      }
    },
    [dailyTasks, progressMap, updateItemProgress]
  );

  const deferDailyTask = useCallback(
    async (taskId: string) => {
      const target = dailyTasks.find((t) => t.id === taskId);
      if (!target) return;
      const tomorrow = addDaysISO(target.scheduled_date, 1);
      const nextDeferred = (target.deferred_count || 0) + 1;

      setDailyTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, scheduled_date: tomorrow, deferred_count: nextDeferred } : t
        )
      );

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase
          .from("daily_tasks")
          .update({ scheduled_date: tomorrow, deferred_count: nextDeferred })
          .eq("id", taskId);
      }
    },
    [dailyTasks]
  );

  const pullNextTask = useCallback(async () => {
    const today = getTodayISO();
    const todayList = dailyTasks.filter((t) => t.scheduled_date === today);
    const expandedCap: DayCapacity = {
      ...dayCapacity,
      recommendedMinutes: todayList.reduce((a, t) => a + t.est_minutes, 0) + 45,
    };
    const nextBatch = generateMicroTasksForToday(progressMap, todayList, expandedCap, today);
    const single = nextBatch.slice(0, 1);
    if (single.length === 0) return;

    setDailyTasks((prev) => [...prev, ...single]);
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("daily_tasks").upsert(single);
    }
  }, [dailyTasks, dayCapacity, progressMap]);

  const addCustomTask = useCallback(
    async (title: string, track: DailyTask["track"], estMinutes: number) => {
      const task: DailyTask = {
        id: `custom_${Date.now()}`,
        title,
        track,
        est_minutes: estMinutes,
        scheduled_date: getTodayISO(),
        done: false,
        deferred_count: 0,
      };
      setDailyTasks((prev) => [...prev, task]);
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("daily_tasks").insert(task);
      }
    },
    []
  );

  const deleteDailyTask = useCallback(async (taskId: string) => {
    setDailyTasks((prev) => prev.filter((t) => t.id !== taskId));
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("daily_tasks").delete().eq("id", taskId);
    }
  }, []);

  const logSession = useCallback(async (track: string, minutes: number, note: string) => {
    const entry: StudyLog = {
      id: `log_${Date.now()}`,
      date: getTodayISO(),
      track,
      minutes,
      note,
    };
    setStudyLogs((prev) => [entry, ...prev]);
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("study_logs").insert(entry);
    }
  }, []);

  const addResource = useCallback(
    async (item: Omit<ResourceItem, "id" | "status" | "is_custom">) => {
      const created: ResourceItem = {
        ...item,
        id: `res_${Date.now()}`,
        status: "To Start",
        is_custom: true,
      };
      setResources((prev) => [created, ...prev]);
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("resources").insert(created);
      }
    },
    []
  );

  const updateResourceStatus = useCallback(async (id: string, status: ResourceItem["status"]) => {
    setResources((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("resources").update({ status }).eq("id", id);
    }
  }, []);

  const deleteResource = useCallback(async (id: string) => {
    setResources((prev) => prev.filter((r) => r.id !== id));
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("resources").delete().eq("id", id);
    }
  }, []);

  const addApplication = useCallback(async (item: Omit<ApplicationItem, "id">) => {
    const created: ApplicationItem = { ...item, id: `app_${Date.now()}` };
    setApplications((prev) => [created, ...prev]);
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("applications").insert(created);
    }
  }, []);

  const updateApplicationStatus = useCallback(
    async (id: string, status: ApplicationItem["status"]) => {
      const today = getTodayISO();
      setApplications((prev) =>
        prev.map((a) =>
          a.id === id
            ? { ...a, status, applied_at: status === "Applied" && !a.applied_at ? today : a.applied_at }
            : a
        )
      );
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase
          .from("applications")
          .update({
            status,
            applied_at: status === "Applied" ? today : undefined,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id);
      }
    },
    []
  );

  const deleteApplication = useCallback(async (id: string) => {
    setApplications((prev) => prev.filter((a) => a.id !== id));
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("applications").delete().eq("id", id);
    }
  }, []);

  const syncJobs = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/jobs/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ atsWatchlist }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { total: 0, error: data.error || "Sync failed" };
      }
      const items = (data.items || []) as JobFeedItem[];
      setJobFeed(items);

      const supabase = getSupabaseClient();
      if (supabase && items.length > 0) {
        await supabase.from("job_feed_cache").upsert(items);
      }
      return { total: items.length };
    } catch (e) {
      return { total: 0, error: e instanceof Error ? e.message : "Network error" };
    } finally {
      setSyncing(false);
    }
  }, [atsWatchlist]);

  const autoScheduleToday = useCallback(async () => {
    const today = getTodayISO();
    const pending = dailyTasks.filter(
      (t) => t.scheduled_date === today && !t.done && !t.calendar_event_id
    );
    if (pending.length === 0) return { scheduledCount: 0, error: "No unscheduled pending tasks." };

    const res = await fetch("/api/calendar/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: today, tasks: pending }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { scheduledCount: 0, error: data.error || "Calendar schedule failed" };
    }

    const scheduled = (data.scheduled || []) as Array<{ taskId: string; eventId: string }>;
    if (scheduled.length > 0) {
      const map = new Map(scheduled.map((s) => [s.taskId, s.eventId]));
      setDailyTasks((prev) =>
        prev.map((t) => (map.has(t.id) ? { ...t, calendar_event_id: map.get(t.id) } : t))
      );
      const supabase = getSupabaseClient();
      if (supabase) {
        for (const s of scheduled) {
          await supabase
            .from("daily_tasks")
            .update({ calendar_event_id: s.eventId })
            .eq("id", s.taskId);
        }
      }
      await refreshCalendar();
    }

    return { scheduledCount: scheduled.length };
  }, [dailyTasks, refreshCalendar]);

  const updateAtsWatchlist = useCallback(async (list: ATSWatchTarget[]) => {
    setAtsWatchlist(list);
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("user_settings")
        .upsert({ id: "default", ats_watch_list: list, updated_at: new Date().toISOString() });
    }
  }, []);

  const exportJSON = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      progressMap,
      dailyTasks,
      resources,
      applications,
      studyLogs,
      examDates,
      atsWatchlist,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `prep-hq-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [progressMap, dailyTasks, resources, applications, studyLogs, examDates, atsWatchlist]);

  const importJSON = useCallback(async (raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.progressMap) setProgressMap(parsed.progressMap);
      if (parsed.dailyTasks) setDailyTasks(parsed.dailyTasks);
      if (parsed.resources) setResources(parsed.resources);
      if (parsed.applications) setApplications(parsed.applications);
      if (parsed.studyLogs) setStudyLogs(parsed.studyLogs);
      if (parsed.examDates) setExamDates(parsed.examDates);
      if (parsed.atsWatchlist) setAtsWatchlist(parsed.atsWatchlist);
      return true;
    } catch {
      return false;
    }
  }, []);

  const value: PrepContextValue = {
    loaded,
    dbConnected,
    syncing,
    theme,
    toggleTheme,
    progressMap,
    dailyTasks,
    resources,
    applications,
    studyLogs,
    jobFeed,
    examDates,
    atsWatchlist,
    calendarConfigured,
    calendarEvents,
    calendarBusyMinutes,
    dayCapacity,
    streak,
    updateItemProgress,
    gradeSM2,
    toggleDailyTask,
    deferDailyTask,
    pullNextTask,
    addCustomTask,
    deleteDailyTask,
    logSession,
    addResource,
    updateResourceStatus,
    deleteResource,
    addApplication,
    updateApplicationStatus,
    deleteApplication,
    syncJobs,
    refreshCalendar,
    autoScheduleToday,
    updateAtsWatchlist,
    exportJSON,
    importJSON,
  };

  return <PrepContext.Provider value={value}>{children}</PrepContext.Provider>;
}

export function usePrep() {
  const ctx = useContext(PrepContext);
  if (!ctx) throw new Error("usePrep must be used inside PrepProvider");
  return ctx;
}
