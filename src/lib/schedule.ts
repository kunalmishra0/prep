import { DSA_PROBLEMS } from "@/data/dsa-sheet";
import { PYTHON_EXERCISES } from "@/data/python-sheet";
import { ROADMAP_TOPICS } from "@/data/roadmap-data";
import { DailyTask, ExamDateEntry, ItemProgress, RoadmapPillar } from "@/types/prep";
import { addDaysISO, getTodayISO } from "@/lib/sm2";

export interface DayCapacity {
  mode: "exam_day" | "day_before_exam" | "exam_gap" | "weekday" | "weekend";
  label: string;
  recommendedMinutes: number;
  reason: string;
}

export interface ScheduleProfile {
  phase: "Foundations-First" | "Balanced Execution";
  pythonFoundationDone: number;
  pythonFoundationTotal: number;
  dsaDone: number;
  detail: string;
}

const KNOWN_ITEM_IDS = new Set<string>([
  ...DSA_PROBLEMS.map((p) => p.id),
  ...PYTHON_EXERCISES.map((ex) => ex.id),
  ...ROADMAP_TOPICS.map((t) => t.id),
]);

export function isValidCurriculumItem(itemId: string | null | undefined): boolean {
  if (!itemId) return true; // Custom user task without linked curriculum ID
  return KNOWN_ITEM_IDS.has(itemId);
}

export function isPrerequisitesMet(
  prerequisites: string[] | undefined,
  progressMap: Record<string, ItemProgress>
): boolean {
  if (!prerequisites || prerequisites.length === 0) return true;
  return prerequisites.every((id) => {
    const st = progressMap[id]?.status;
    return st === "done" || st === "revisit";
  });
}

export function getScheduleProfile(progressMap: Record<string, ItemProgress>): ScheduleProfile {
  const pyFoundations = PYTHON_EXERCISES.filter((ex) => ex.level === "Foundation");
  const pythonFoundationDone = pyFoundations.filter(
    (ex) => progressMap[ex.id]?.status === "done"
  ).length;
  const dsaDone = DSA_PROBLEMS.filter((p) => progressMap[p.id]?.status === "done").length;

  const pyRatio = pyFoundations.length > 0 ? pythonFoundationDone / pyFoundations.length : 1;
  const isFoundationsFirst = pyRatio < 0.5 || dsaDone < 15;

  return {
    phase: isFoundationsFirst ? "Foundations-First" : "Balanced Execution",
    pythonFoundationDone,
    pythonFoundationTotal: pyFoundations.length,
    dsaDone,
    detail: isFoundationsFirst
      ? `Prioritizing Python Foundations (${pythonFoundationDone}/${pyFoundations.length}) & Core DSA (${dsaDone}/15 target) before flagship/advanced modules.`
      : "Foundations cleared — balancing DSA, Python production drills, QueryGuard, AI/ML & FDE.",
  };
}

export function getDayCapacity(
  examDates: ExamDateEntry[],
  busyMinutesFromCalendar = 0,
  todayISO = getTodayISO()
): DayCapacity {
  const tomorrowISO = addDaysISO(todayISO, 1);
  const examToday = examDates.find((e) => e.date === todayISO);
  const examTomorrow = examDates.find((e) => e.date === tomorrowISO);

  const [y, m, d] = todayISO.split("-").map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  // Exam window runs through 2027-01-04
  const inExamSeason = todayISO <= "2027-01-04";

  let baseMinutes = isWeekend ? 270 : 180;
  let mode: DayCapacity["mode"] = isWeekend ? "weekend" : "weekday";
  let label = isWeekend ? "Weekend Deep Sprint (4.5h)" : "Weekday Sprint (3h)";
  let reason = isWeekend
    ? "Sat/Sun budget: 4–5 hrs across DSA, projects & mocks."
    : "Weekday budget: up to 3 hrs split across core blocks.";

  if (examToday) {
    mode = "exam_day";
    baseMinutes = 30;
    label = `Exam Day (${examToday.label})`;
    reason = "30m light maintenance only; prioritize your college exam.";
  } else if (examTomorrow) {
    mode = "day_before_exam";
    baseMinutes = 35;
    label = `Pre-Exam (${examTomorrow.label})`;
    reason = "30–35m light DSA/Python refresher only; rest for tomorrow.";
  } else if (inExamSeason) {
    mode = "exam_gap";
    baseMinutes = isWeekend ? 180 : 120;
    label = "Exam-Window Gap Day";
    reason = "Non-exam day: 2–3h steady Foundations + DSA while keeping exam prep safe.";
  }

  // Adjust downward if Google Calendar shows heavy busy commitments (>5 hrs)
  const calendarAdjusted =
    busyMinutesFromCalendar > 300
      ? Math.max(30, baseMinutes - Math.round((busyMinutesFromCalendar - 300) * 0.4))
      : baseMinutes;

  return {
    mode,
    label,
    recommendedMinutes: calendarAdjusted,
    reason:
      busyMinutesFromCalendar > 0
        ? `${reason} (${(busyMinutesFromCalendar / 60).toFixed(1)}h booked on Calendar)`
        : reason,
  };
}

function mapPillarToTrack(pillar: RoadmapPillar): DailyTask["track"] {
  if (pillar === "Full-Stack & Backend" || pillar === "CS Core") return "SWE";
  if (pillar === "FDE & Open-Source") return "FDE";
  return "AI/ML";
}

/**
 * Foundations-First Reasoning Engine:
 * 1. Due SM-2 reviews across DSA, Python & Roadmap first (retention highest ROI)
 * 2. In Foundations-First mode: weights Python Foundation refreshers + Core Easy/Medium DSA + Foundation Roadmap steps
 * 3. In Balanced Execution mode: rotates DSA, unlocked Python Intermediate/Production drills, QueryGuard & unlocked Roadmap pillars
 */
export function generateMicroTasksForToday(
  progressMap: Record<string, ItemProgress>,
  existingTodayTasks: DailyTask[],
  capacity: DayCapacity,
  todayISO = getTodayISO()
): DailyTask[] {
  const existingLinked = new Set(existingTodayTasks.map((t) => t.linked_item_id).filter(Boolean));
  const usedMinutes = existingTodayTasks.reduce((acc, t) => acc + t.est_minutes, 0);
  let remaining = Math.max(0, capacity.recommendedMinutes - usedMinutes);

  if (remaining < 10 && existingTodayTasks.length > 0) return [];

  const profile = getScheduleProfile(progressMap);
  const generated: DailyTask[] = [];
  const pushTask = (task: DailyTask): boolean => {
    if (remaining < 10 && generated.length > 0) return false;
    generated.push(task);
    existingLinked.add(task.linked_item_id);
    remaining = Math.max(0, remaining - task.est_minutes);
    return true;
  };

  // 1. Due SM-2 reviews first (DSA + Python + Roadmap)
  const dueDsa = DSA_PROBLEMS.filter((p) => {
    const prog = progressMap[p.id];
    return prog?.next_review_at && prog.next_review_at <= todayISO && !existingLinked.has(p.id);
  });
  for (const prob of dueDsa.slice(0, 2)) {
    if (
      !pushTask({
        id: `task_${prob.id}_${todayISO}`,
        title: `Review (SM-2): ${prob.title} [${prob.pattern}]`,
        track: "DSA",
        est_minutes: 25,
        linked_item_id: prob.id,
        linked_url: prob.leetcodeUrl,
        scheduled_date: todayISO,
        done: false,
        deferred_count: 0,
      })
    ) {
      break;
    }
  }

  const duePy = PYTHON_EXERCISES.filter((ex) => {
    const prog = progressMap[ex.id];
    return prog?.next_review_at && prog.next_review_at <= todayISO && !existingLinked.has(ex.id);
  });
  for (const ex of duePy.slice(0, 1)) {
    pushTask({
      id: `task_${ex.id}_${todayISO}`,
      title: `Review (SM-2): ${ex.title}`,
      track: "Python",
      est_minutes: Math.min(25, ex.estMinutes),
      linked_item_id: ex.id,
      linked_url: ex.url,
      scheduled_date: todayISO,
      done: false,
      deferred_count: 0,
    });
  }

  const isLightDay = capacity.mode === "exam_day" || capacity.mode === "day_before_exam";

  // 2. Python Drills (ordered, prereqs met; Foundation prioritized during Foundations-First)
  const pythonCandidates = [...PYTHON_EXERCISES]
    .filter((ex) => {
      const st = progressMap[ex.id]?.status;
      if (st === "done" || existingLinked.has(ex.id)) return false;
      if (!isPrerequisitesMet(ex.prerequisites, progressMap)) return false;
      if (profile.phase === "Foundations-First" && ex.level === "Production") return false;
      return true;
    })
    .sort((a, b) => a.order - b.order);

  const pythonQuota = isLightDay ? 1 : profile.phase === "Foundations-First" ? 2 : 1;
  for (const ex of pythonCandidates.slice(0, pythonQuota)) {
    if (
      !pushTask({
        id: `task_${ex.id}_${todayISO}`,
        title: `Python (${ex.level}): ${ex.title}`,
        track: "Python",
        est_minutes: ex.estMinutes,
        linked_item_id: ex.id,
        linked_url: ex.url,
        scheduled_date: todayISO,
        done: false,
        deferred_count: 0,
      })
    ) {
      break;
    }
  }

  // 3. DSA Problems (Easy & Medium core first in Foundations-First)
  const diffRank = { Easy: 0, Medium: 1, Hard: 2 };
  const dsaCandidates = [...DSA_PROBLEMS]
    .filter((p) => {
      const st = progressMap[p.id]?.status;
      if (st === "done" || existingLinked.has(p.id)) return false;
      if (profile.phase === "Foundations-First" && p.difficulty === "Hard") return false;
      return true;
    })
    .sort((a, b) => {
      if (profile.phase === "Foundations-First") {
        return diffRank[a.difficulty] - diffRank[b.difficulty];
      }
      return 0;
    });

  const dsaQuota = isLightDay ? 1 : profile.phase === "Foundations-First" ? 2 : 2;
  for (const prob of dsaCandidates.slice(0, dsaQuota)) {
    if (
      !pushTask({
        id: `task_${prob.id}_${todayISO}`,
        title: `DSA: ${prob.title} (${prob.pattern})`,
        track: "DSA",
        est_minutes: prob.difficulty === "Easy" ? 25 : 35,
        linked_item_id: prob.id,
        linked_url: prob.leetcodeUrl,
        scheduled_date: todayISO,
        done: false,
        deferred_count: 0,
      })
    ) {
      break;
    }
  }

  // 4. Atomic Roadmap Subtopics (prerequisite-gated, Foundations-First weights foundation/core stages)
  if (!isLightDay) {
    const stageRank = { foundation: 0, core: 1, advanced: 2 };
    const roadmapCandidates = [...ROADMAP_TOPICS]
      .filter((topic) => {
        const st = progressMap[topic.id]?.status;
        if (st === "done" || existingLinked.has(topic.id)) return false;
        if (!isPrerequisitesMet(topic.prerequisites, progressMap)) return false;
        if (profile.phase === "Foundations-First" && topic.stage === "advanced") return false;
        return true;
      })
      .sort((a, b) => {
        if (profile.phase === "Foundations-First") {
          const sd = stageRank[a.stage] - stageRank[b.stage];
          if (sd !== 0) return sd;
        }
        return a.order - b.order;
      });

    // Pick diverse pillars so a single pillar doesn't monopolize a full day
    const pickedPillars = new Set<string>();
    const roadmapQuota = remaining >= 90 ? 2 : 1;
    for (const topic of roadmapCandidates) {
      if (pickedPillars.size >= roadmapQuota) break;
      if (pickedPillars.has(topic.pillar)) continue;
      if (topic.estMinutes > remaining + 15 && generated.length > 0) continue;

      const added = pushTask({
        id: `task_${topic.id}_${todayISO}`,
        title: `${topic.module}: ${topic.title}`,
        track: mapPillarToTrack(topic.pillar),
        est_minutes: Math.min(45, topic.estMinutes),
        linked_item_id: topic.id,
        linked_url: topic.resourceUrl,
        scheduled_date: todayISO,
        done: false,
        deferred_count: 0,
      });
      if (added) {
        pickedPillars.add(topic.pillar);
      }
    }
  }

  return generated;
}
