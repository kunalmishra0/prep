"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  StopwatchState,
  StudyLog,
} from "@/types/prep";
import { INITIAL_ATS_WATCHLIST, INITIAL_EXAM_DATES, INITIAL_RESOURCES } from "@/data/resources-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { addDaysISO, computeSM2, getTodayISO } from "@/lib/sm2";
import { dedupeJobs } from "@/lib/jobEligibility";
import {
  DayCapacity,
  generateMicroTasksForToday,
  getDayCapacity,
  isValidCurriculumItem,
} from "@/lib/schedule";

const LOCAL_CACHE_KEY = "prep_hq_cache_v3";
const THEME_KEY = "prep_hq_theme";
const STOPWATCH_KEY = "prep_hq_stopwatch_v1";
export const MIN_STOPWATCH_MS = 10 * 60 * 1000; // 10 minutes enforced minimum

const DEFAULT_STOPWATCH: StopwatchState = {
  accumulatedMs: 0,
  segmentStartMs: null,
  lastTickMs: null,
  running: false,
  track: "DSA",
  note: "",
};

interface PrepContextValue {
  loaded: boolean;
  dbConnected: boolean;
  syncing: boolean;
  verifyingJobs: boolean;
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

  // Persistent Stopwatch (pauses automatically on full reload; 10m min to save)
  stopwatch: StopwatchState;
  stopwatchElapsedMs: number;
  startStopwatch: () => void;
  pauseStopwatch: () => void;
  resetStopwatch: () => void;
  setStopwatchMeta: (patch: Partial<Pick<StopwatchState, "track" | "note">>) => void;
  stopAndSaveStopwatch: () => Promise<{ saved: boolean; minutes?: number; error?: string }>;

  updateItemProgress: (
    itemId: string,
    kind: "dsa" | "python" | "roadmap",
    patch: Partial<ItemProgress>
  ) => Promise<void>;
  gradeSM2: (itemId: string, kind: "dsa" | "python" | "roadmap", quality: number) => Promise<void>;
  toggleDailyTask: (taskId: string) => Promise<void>;
  deferDailyTask: (taskId: string) => Promise<void>;
  pullNextTask: () => Promise<void>;
  regenerateTodaysPlan: () => Promise<void>;
  addCustomTask: (title: string, track: DailyTask["track"], estMinutes: number) => Promise<void>;
  deleteDailyTask: (taskId: string) => Promise<void>;

  addResource: (item: Omit<ResourceItem, "id" | "status" | "is_custom">) => Promise<void>;
  updateResourceStatus: (id: string, status: ResourceItem["status"]) => Promise<void>;
  deleteResource: (id: string) => Promise<void>;

  addApplication: (item: Omit<ApplicationItem, "id">) => Promise<void>;
  updateApplicationStatus: (id: string, status: ApplicationItem["status"]) => Promise<void>;
  deleteApplication: (id: string) => Promise<void>;

  syncJobs: () => Promise<{ total: number; droppedExpired?: number; error?: string }>;
  verifyJobFeed: () => Promise<{ alive: number; removed: number; error?: string }>;
  dismissJobFeedItem: (item: JobFeedItem) => Promise<void>;
  ingestAlertText: (rawText: string, source?: string) => Promise<{ count: number; droppedExpired?: number; error?: string }>;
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

function getJobDismissKey(item: Pick<JobFeedItem, "id" | "url">): string {
  const cleanUrl = (item.url || "").split("?")[0].trim().toLowerCase();
  return cleanUrl || item.id;
}

function hydrateJobFeedItem(raw: JobFeedItem): JobFeedItem {
  const tags = Array.isArray(raw.tags) ? raw.tags : [];
  const loc = (raw.location || "").toLowerCase();
  const workMode: JobFeedItem["workMode"] =
    raw.workMode ||
    (tags.includes("India") || /india|bengaluru|bangalore|hyderabad|pune|delhi|mumbai|noida/i.test(loc)
      ? "India"
      : "Global Remote");
  const roleType: JobFeedItem["roleType"] =
    raw.roleType ||
    (tags.includes("Student / Grad 2028") ? "Student / Grad 2028" : "Internship");
  const unpaid = typeof raw.unpaid === "boolean" ? raw.unpaid : tags.includes("Unpaid");
  const linkStatus: JobFeedItem["linkStatus"] =
    raw.linkStatus || (tags.includes("Unverified (Auth)") ? "unverified_auth" : "verified");
  return { ...raw, workMode, roleType, unpaid, linkStatus };
}

function serializeJobFeedRow(item: JobFeedItem) {
  const cleanTags = (item.tags || []).filter((t) => t !== "Unverified (Auth)");
  if (item.linkStatus === "unverified_auth") cleanTags.push("Unverified (Auth)");
  return {
    id: item.id,
    title: item.title,
    company: item.company,
    location: item.location,
    source: item.source,
    url: item.url,
    posted_at: item.posted_at,
    summary: item.summary,
    tags: cleanTags,
    fetched_at: new Date().toISOString(),
  };
}

function sortJobsVerifiedFirst(items: JobFeedItem[]): JobFeedItem[] {
  return [...items].sort((a, b) => {
    const ar = a.linkStatus === "unverified_auth" ? 1 : 0;
    const br = b.linkStatus === "unverified_auth" ? 1 : 0;
    return ar - br;
  });
}

export function formatStopwatchDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function PrepProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [verifyingJobs, setVerifyingJobs] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [progressMap, setProgressMap] = useState<Record<string, ItemProgress>>({});
  const [dailyTasks, setDailyTasks] = useState<DailyTask[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>(INITIAL_RESOURCES);
  const [applications, setApplications] = useState<ApplicationItem[]>(DEFAULT_APPLICATIONS);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [jobFeed, setJobFeed] = useState<JobFeedItem[]>([]);
  const [examDates, setExamDates] = useState<ExamDateEntry[]>(INITIAL_EXAM_DATES);
  const [atsWatchlist, setAtsWatchlist] = useState<ATSWatchTarget[]>(INITIAL_ATS_WATCHLIST);
  const [dismissedResources, setDismissedResources] = useState<string[]>([]);
  const [dismissedJobs, setDismissedJobs] = useState<string[]>([]);

  const [calendarConfigured, setCalendarConfigured] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventSummary[]>([]);
  const [calendarBusyMinutes, setCalendarBusyMinutes] = useState(0);

  // Stopwatch state — initializes paused (folding elapsed up to lastTickMs if reload interrupted a run)
  const [stopwatch, setStopwatch] = useState<StopwatchState>(DEFAULT_STOPWATCH);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
  const stopwatchInitializedRef = useRef(false);

  const dbConnected = isSupabaseConfigured();

  // Theme initialization
  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY) as "light" | "dark" | null;
    const preferred =
      saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(preferred);
    document.documentElement.classList.toggle("dark", preferred === "dark");
  }, []);

  // Stopwatch initialization on mount / page refresh -> ALWAYS pause on full page load
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STOPWATCH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StopwatchState>;
        let acc = Math.max(0, Number(parsed.accumulatedMs || 0));
        if (parsed.running && parsed.segmentStartMs) {
          const endPoint = parsed.lastTickMs || parsed.segmentStartMs;
          const delta = Math.max(0, Math.min(endPoint - parsed.segmentStartMs, 12 * 3600 * 1000));
          acc += delta;
        }
        setStopwatch({
          accumulatedMs: acc,
          segmentStartMs: null,
          lastTickMs: null,
          running: false,
          track: (parsed.track as DailyTask["track"]) || "DSA",
          note: String(parsed.note || ""),
        });
      }
    } catch {
      // Ignore corrupt stopwatch state
    }
    stopwatchInitializedRef.current = true;
  }, []);

  // Persist stopwatch & tick every 1s while running
  useEffect(() => {
    if (!stopwatchInitializedRef.current) return;
    try {
      localStorage.setItem(STOPWATCH_KEY, JSON.stringify(stopwatch));
    } catch {
      // Ignore quota errors
    }
  }, [stopwatch]);

  useEffect(() => {
    if (!stopwatch.running) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowTickMs(t);
      setStopwatch((prev) => (prev.running ? { ...prev, lastTickMs: t } : prev));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stopwatch.running]);

  const stopwatchElapsedMs = useMemo(() => {
    if (!stopwatch.running || stopwatch.segmentStartMs === null) {
      return stopwatch.accumulatedMs;
    }
    return stopwatch.accumulatedMs + Math.max(0, nowTickMs - stopwatch.segmentStartMs);
  }, [stopwatch, nowTickMs]);

  const startStopwatch = useCallback(() => {
    const t = Date.now();
    setNowTickMs(t);
    setStopwatch((prev) =>
      prev.running
        ? prev
        : {
            ...prev,
            running: true,
            segmentStartMs: t,
            lastTickMs: t,
          }
    );
  }, []);

  const pauseStopwatch = useCallback(() => {
    const t = Date.now();
    setNowTickMs(t);
    setStopwatch((prev) => {
      if (!prev.running) return prev;
      const delta = prev.segmentStartMs ? Math.max(0, t - prev.segmentStartMs) : 0;
      return {
        ...prev,
        accumulatedMs: prev.accumulatedMs + delta,
        segmentStartMs: null,
        lastTickMs: null,
        running: false,
      };
    });
  }, []);

  const resetStopwatch = useCallback(() => {
    setStopwatch((prev) => ({
      ...prev,
      accumulatedMs: 0,
      segmentStartMs: null,
      lastTickMs: null,
      running: false,
      note: "",
    }));
  }, []);

  const setStopwatchMeta = useCallback(
    (patch: Partial<Pick<StopwatchState, "track" | "note">>) => {
      setStopwatch((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const stopAndSaveStopwatch = useCallback(async () => {
    const t = Date.now();
    const totalMs =
      stopwatch.running && stopwatch.segmentStartMs
        ? stopwatch.accumulatedMs + Math.max(0, t - stopwatch.segmentStartMs)
        : stopwatch.accumulatedMs;

    if (totalMs < MIN_STOPWATCH_MS) {
      return {
        saved: false,
        error: "Run the stopwatch for at least 10:00 before logging a session.",
      };
    }

    const minutes = Math.max(10, Math.round(totalMs / 60000));
    const entry: StudyLog = {
      id: `log_${t}`,
      date: getTodayISO(),
      track: stopwatch.track,
      minutes,
      note: stopwatch.note.trim() || `${stopwatch.track} timed focus session`,
      created_at: new Date(t).toISOString(),
    };

    setStudyLogs((prev) => [entry, ...prev]);
    setStopwatch({
      accumulatedMs: 0,
      segmentStartMs: null,
      lastTickMs: null,
      running: false,
      track: stopwatch.track,
      note: "",
    });

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("study_logs").insert({
        id: entry.id,
        date: entry.date,
        track: entry.track,
        minutes: entry.minutes,
        note: entry.note,
      });
    }

    return { saved: true, minutes };
  }, [stopwatch]);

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
          dismissedResources,
          dismissedJobs,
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
    dismissedResources,
    dismissedJobs,
  ]);

  const refreshCalendar = useCallback(async () => {
    try {
      const today = getTodayISO();
      const res = await fetch(`/api/calendar/today?date=${today}`, {
        signal: AbortSignal.timeout(20000),
      });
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
            supabase.from("study_logs").select("*").order("created_at", { ascending: false }).limit(365),
            supabase.from("job_feed_cache").select("*").order("fetched_at", { ascending: false }).limit(120),
            supabase.from("user_settings").select("*").eq("id", "default").maybeSingle(),
          ]);

          if (!active) return;

          const pMap: Record<string, ItemProgress> = {};
          for (const row of (pRes.data || []) as ItemProgress[]) {
            pMap[row.item_id] = row;
          }
          setProgressMap(pMap);

          let resolvedExams = INITIAL_EXAM_DATES;
          let dismissedResList: string[] = Array.isArray(localData.dismissedResources)
            ? (localData.dismissedResources as string[])
            : [];
          let dismissedJobList: string[] = Array.isArray(localData.dismissedJobs)
            ? (localData.dismissedJobs as string[])
            : [];

          if (cfgRes.data) {
            if (Array.isArray(cfgRes.data.exam_dates) && cfgRes.data.exam_dates.length > 0) {
              resolvedExams = cfgRes.data.exam_dates as ExamDateEntry[];
              setExamDates(resolvedExams);
            }
            if (Array.isArray(cfgRes.data.ats_watch_list) && cfgRes.data.ats_watch_list.length > 0) {
              setAtsWatchlist(cfgRes.data.ats_watch_list as ATSWatchTarget[]);
            }
            if (Array.isArray(cfgRes.data.dismissed_resources)) {
              dismissedResList = cfgRes.data.dismissed_resources as string[];
            }
            if (Array.isArray(cfgRes.data.dismissed_jobs)) {
              dismissedJobList = cfgRes.data.dismissed_jobs as string[];
            }
          } else {
            await supabase.from("user_settings").upsert({
              id: "default",
              exam_dates: INITIAL_EXAM_DATES,
              ats_watch_list: INITIAL_ATS_WATCHLIST,
              dismissed_resources: dismissedResList,
              dismissed_jobs: dismissedJobList,
            });
          }

          setDismissedResources(dismissedResList);
          setDismissedJobs(dismissedJobList);
          const dismissedResSet = new Set(dismissedResList);
          const dismissedJobSet = new Set(dismissedJobList);

          // Migrate old default seed `res-1..res-29` (non-custom) to full grouped `bm-*` library
          const dbResources = (rRes.data || []) as ResourceItem[];
          const legacySeedIds = dbResources
            .filter((r) => !r.is_custom && /^res-\d+$/.test(r.id))
            .map((r) => r.id);
          if (legacySeedIds.length > 0) {
            await supabase.from("resources").delete().in("id", legacySeedIds);
          }
          const customOrModern = dbResources.filter(
            (r) => !( !r.is_custom && /^res-\d+$/.test(r.id) ) && !dismissedResSet.has(r.id)
          );
          const presentResIds = new Set(customOrModern.map((r) => r.id));
          const missingBookmarks = INITIAL_RESOURCES.filter(
            (r) => !presentResIds.has(r.id) && !dismissedResSet.has(r.id)
          );
          if (missingBookmarks.length > 0) {
            await supabase.from("resources").upsert(missingBookmarks, { onConflict: "id" });
          }
          setResources([...customOrModern, ...missingBookmarks]);

          if (aRes.data && aRes.data.length > 0) {
            setApplications(aRes.data as ApplicationItem[]);
          } else {
            await supabase.from("applications").upsert(DEFAULT_APPLICATIONS);
            setApplications(DEFAULT_APPLICATIONS);
          }

          setStudyLogs((sRes.data || []) as StudyLog[]);
          const loadedFeed = ((jRes.data || []) as JobFeedItem[])
            .map(hydrateJobFeedItem)
            .filter((j) => !dismissedJobSet.has(getJobDismissKey(j)) && !dismissedJobSet.has(j.id));
          setJobFeed(sortJobsVerifiedFirst(loadedFeed));

          // Prune stale uncompleted tasks linked to removed/pre-expansion IDs
          const existingDaily = (dRes.data || []) as DailyTask[];
          const staleIds = existingDaily
            .filter((t) => !t.done && t.linked_item_id && !isValidCurriculumItem(t.linked_item_id))
            .map((t) => t.id);
          if (staleIds.length > 0) {
            await supabase.from("daily_tasks").delete().in("id", staleIds);
          }
          const cleanDaily = existingDaily.filter((t) => !staleIds.includes(t.id));
          const todaysValid = cleanDaily.filter((t) => t.scheduled_date === today);
          if (todaysValid.length === 0) {
            const cap = getDayCapacity(resolvedExams, 0, today);
            const generated = generateMicroTasksForToday(pMap, [], cap, today);
            if (generated.length > 0) {
              await supabase.from("daily_tasks").upsert(generated);
            }
            setDailyTasks([...cleanDaily, ...generated]);
          } else {
            setDailyTasks(cleanDaily);
          }
        } catch {
          if (localData.progressMap) setProgressMap(localData.progressMap as Record<string, ItemProgress>);
          if (localData.dailyTasks) setDailyTasks(localData.dailyTasks as DailyTask[]);
        }
      } else {
        const pMap = (localData.progressMap as Record<string, ItemProgress>) || {};
        const storedDaily = (localData.dailyTasks as DailyTask[]) || [];
        const storedExams = (localData.examDates as ExamDateEntry[]) || INITIAL_EXAM_DATES;
        const storedDismissedRes = (localData.dismissedResources as string[]) || [];
        const storedDismissedJobs = (localData.dismissedJobs as string[]) || [];
        const disResSet = new Set(storedDismissedRes);
        const disJobSet = new Set(storedDismissedJobs);

        setDismissedResources(storedDismissedRes);
        setDismissedJobs(storedDismissedJobs);
        setProgressMap(pMap);

        const localRes = ((localData.resources as ResourceItem[]) || []).filter(
          (r) => !(!r.is_custom && /^res-\d+$/.test(r.id)) && !disResSet.has(r.id)
        );
        const localResIds = new Set(localRes.map((r) => r.id));
        const missingLocalBm = INITIAL_RESOURCES.filter(
          (r) => !localResIds.has(r.id) && !disResSet.has(r.id)
        );
        setResources([...localRes, ...missingLocalBm]);

        if (localData.applications) setApplications(localData.applications as ApplicationItem[]);
        if (localData.studyLogs) setStudyLogs(localData.studyLogs as StudyLog[]);
        if (localData.jobFeed) {
          const loadedLocalFeed = ((localData.jobFeed as JobFeedItem[]) || [])
            .map(hydrateJobFeedItem)
            .filter((j) => !disJobSet.has(getJobDismissKey(j)) && !disJobSet.has(j.id));
          setJobFeed(sortJobsVerifiedFirst(loadedLocalFeed));
        }
        setExamDates(storedExams);
        if (localData.atsWatchlist) setAtsWatchlist(localData.atsWatchlist as ATSWatchTarget[]);

        const cleanLocalDaily = storedDaily.filter(
          (t) => t.done || isValidCurriculumItem(t.linked_item_id)
        );
        const todaysTasks = cleanLocalDaily.filter((t) => t.scheduled_date === today);
        if (todaysTasks.length === 0) {
          const cap = getDayCapacity(storedExams, 0, today);
          const generated = generateMicroTasksForToday(pMap, [], cap, today);
          setDailyTasks([
            ...cleanLocalDaily.filter((t) => t.scheduled_date >= addDaysISO(today, -1)),
            ...generated,
          ]);
        } else {
          setDailyTasks(cleanLocalDaily);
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

  const updateItemProgress = useCallback(
    async (
      itemId: string,
      kind: "dsa" | "python" | "roadmap",
      patch: Partial<ItemProgress>
    ) => {
      const nowISO = new Date().toISOString();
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
          updated_at: nowISO,
        };
        return {
          ...prev,
          [itemId]: { ...current, ...patch, item_id: itemId, kind, updated_at: nowISO },
        };
      });

      const supabase = getSupabaseClient();
      if (supabase) {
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
          updated_at: nowISO,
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

  const regenerateTodaysPlan = useCallback(async () => {
    const today = getTodayISO();
    // Preserve done tasks and user-created custom tasks; replace pending auto-generated tasks
    const preservedToday = dailyTasks.filter(
      (t) => t.scheduled_date === today && (t.done || !t.linked_item_id)
    );
    const removedIds = dailyTasks
      .filter((t) => t.scheduled_date === today && !t.done && Boolean(t.linked_item_id))
      .map((t) => t.id);

    const fresh = generateMicroTasksForToday(progressMap, preservedToday, dayCapacity, today);
    setDailyTasks((prev) => [
      ...prev.filter((t) => t.scheduled_date !== today),
      ...preservedToday,
      ...fresh,
    ]);

    const supabase = getSupabaseClient();
    if (supabase) {
      if (removedIds.length > 0) {
        await supabase.from("daily_tasks").delete().in("id", removedIds);
      }
      if (fresh.length > 0) {
        await supabase.from("daily_tasks").upsert(fresh);
      }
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

  const addResource = useCallback(
    async (item: Omit<ResourceItem, "id" | "status" | "is_custom">) => {
      const created: ResourceItem = {
        ...item,
        tier: item.tier || "A",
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

  const deleteResource = useCallback(
    async (id: string) => {
      setResources((prev) => prev.filter((r) => r.id !== id));
      const nextDismissed = Array.from(new Set([...dismissedResources, id]));
      setDismissedResources(nextDismissed);

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("resources").delete().eq("id", id);
        await supabase
          .from("user_settings")
          .upsert({
            id: "default",
            dismissed_resources: nextDismissed,
            updated_at: new Date().toISOString(),
          });
      }
    },
    [dismissedResources]
  );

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

  const dismissJobFeedItem = useCallback(
    async (item: JobFeedItem) => {
      const key = getJobDismissKey(item);
      const nextDismissed = Array.from(new Set([...dismissedJobs, key, item.id]));
      setDismissedJobs(nextDismissed);
      setJobFeed((prev) => prev.filter((j) => j.id !== item.id && getJobDismissKey(j) !== key));

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("job_feed_cache").delete().eq("id", item.id);
        await supabase
          .from("user_settings")
          .upsert({
            id: "default",
            dismissed_jobs: nextDismissed,
            updated_at: new Date().toISOString(),
          });
      }
    },
    [dismissedJobs]
  );

  const verifyJobFeed = useCallback(async () => {
    if (jobFeed.length === 0) return { alive: 0, removed: 0 };
    setVerifyingJobs(true);
    try {
      const res = await fetch("/api/jobs/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: jobFeed }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { alive: jobFeed.length, removed: 0, error: data.error || "Verification failed" };
      }

      const aliveList = sortJobsVerifiedFirst(
        ((data.alive || []) as JobFeedItem[]).map(hydrateJobFeedItem)
      );
      const aliveIds = new Set(aliveList.map((j) => j.id));
      const deadItems = jobFeed.filter((j) => !aliveIds.has(j.id));
      setJobFeed(aliveList);

      if (deadItems.length > 0) {
        const nextDismissed = Array.from(
          new Set([...dismissedJobs, ...deadItems.map(getJobDismissKey)])
        );
        setDismissedJobs(nextDismissed);
        const supabase = getSupabaseClient();
        if (supabase) {
          await supabase
            .from("job_feed_cache")
            .delete()
            .in("id", deadItems.map((d) => d.id));
          await supabase
            .from("user_settings")
            .upsert({
              id: "default",
              dismissed_jobs: nextDismissed,
              updated_at: new Date().toISOString(),
            });
        }
      }

      return { alive: aliveList.length, removed: deadItems.length };
    } catch (e) {
      return {
        alive: jobFeed.length,
        removed: 0,
        error: e instanceof Error ? e.message : "Network error",
      };
    } finally {
      setVerifyingJobs(false);
    }
  }, [jobFeed, dismissedJobs]);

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
      const disSet = new Set(dismissedJobs);
      const synced = ((data.items || []) as JobFeedItem[])
        .map(hydrateJobFeedItem)
        .filter((j) => !disSet.has(getJobDismissKey(j)) && !disSet.has(j.id));
      const existingEmailAlerts = jobFeed.filter(
        (j) =>
          (j.source.startsWith("Gmail") || j.source === "Email Alert Paste") &&
          !disSet.has(getJobDismissKey(j))
      );
      const merged = sortJobsVerifiedFirst(dedupeJobs([...existingEmailAlerts, ...synced]));
      setJobFeed(merged);

      const supabase = getSupabaseClient();
      if (supabase && synced.length > 0) {
        await supabase
          .from("job_feed_cache")
          .upsert(synced.map(serializeJobFeedRow), { onConflict: "id" });
      }
      return { total: merged.length, droppedExpired: Number(data.droppedExpired || 0) };
    } catch (e) {
      return { total: 0, error: e instanceof Error ? e.message : "Network error" };
    } finally {
      setSyncing(false);
    }
  }, [atsWatchlist, jobFeed, dismissedJobs]);

  const ingestAlertText = useCallback(
    async (rawText: string, source = "Email Alert Paste") => {
      try {
        const res = await fetch("/api/jobs/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawText, source }),
        });
        const data = await res.json();
        if (!res.ok) return { count: 0, error: data.error || "Parse failed" };

        const disSet = new Set(dismissedJobs);
        const parsed = ((data.items || []) as JobFeedItem[])
          .map(hydrateJobFeedItem)
          .filter((j) => !disSet.has(getJobDismissKey(j)) && !disSet.has(j.id));
        if (parsed.length > 0) {
          setJobFeed((prev) => sortJobsVerifiedFirst(dedupeJobs([...parsed, ...prev])));
          const supabase = getSupabaseClient();
          if (supabase) {
            await supabase
              .from("job_feed_cache")
              .upsert(parsed.map(serializeJobFeedRow), { onConflict: "id" });
          }
        }
        return { count: parsed.length, droppedExpired: Number(data.droppedExpired || 0) };
      } catch (e) {
        return { count: 0, error: e instanceof Error ? e.message : "Parse failed" };
      }
    },
    [dismissedJobs]
  );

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
    verifyingJobs,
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
    stopwatch,
    stopwatchElapsedMs,
    startStopwatch,
    pauseStopwatch,
    resetStopwatch,
    setStopwatchMeta,
    stopAndSaveStopwatch,
    updateItemProgress,
    gradeSM2,
    toggleDailyTask,
    deferDailyTask,
    pullNextTask,
    regenerateTodaysPlan,
    addCustomTask,
    deleteDailyTask,
    addResource,
    updateResourceStatus,
    deleteResource,
    addApplication,
    updateApplicationStatus,
    deleteApplication,
    syncJobs,
    verifyJobFeed,
    dismissJobFeedItem,
    ingestAlertText,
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
