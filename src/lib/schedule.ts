import { DSA_PROBLEMS } from "@/data/dsa-sheet";
import { PYTHON_EXERCISES } from "@/data/python-sheet";
import { ROADMAP_TOPICS } from "@/data/roadmap-data";
import { DailyTask, ExamDateEntry, ItemProgress } from "@/types/prep";
import { addDaysISO, getTodayISO } from "@/lib/sm2";

export interface DayCapacity {
  mode: "exam_day" | "day_before_exam" | "exam_gap" | "weekday" | "weekend";
  label: string;
  recommendedMinutes: number;
  reason: string;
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
    ? "Sat/Sun target is 4–5 hrs for projects, mocks & deeper DSA."
    : "Weekday target is up to 3 hrs split across DSA, Python & roadmap.";

  if (examToday) {
    mode = "exam_day";
    baseMinutes = 30;
    label = `Exam Day Maintenance (${examToday.label})`;
    reason = "Keep your streak alive with 30m max; focus on your college exam.";
  } else if (examTomorrow) {
    mode = "day_before_exam";
    baseMinutes = 35;
    label = `Day Before ${examTomorrow.label}`;
    reason = "30–35m light DSA/theory maintenance only—save energy for tomorrow.";
  } else if (inExamSeason) {
    mode = "exam_gap";
    baseMinutes = isWeekend ? 180 : 120;
    label = "Exam-Window Gap Day";
    reason = "Non-exam gap day: push 2–3h of DSA & Python while keeping exam prep safe.";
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
        ? `${reason} (Google Calendar: ${(busyMinutesFromCalendar / 60).toFixed(1)}h busy today)`
        : reason,
  };
}

/**
 * Generates concrete bite-sized micro-tasks pulled from DSA, Python, and Roadmap items
 * that fit within today's recommended time budget.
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

  if (remaining < 15 && existingTodayTasks.length > 0) return [];

  const generated: DailyTask[] = [];
  const targetPhaseOrder: Array<"Dec" | "Jan" | "Feb"> =
    todayISO <= "2027-01-04" ? ["Dec", "Jan", "Feb"] : ["Jan", "Feb", "Dec"];

  // 1. Due SM-2 reviews first (highest retention ROI)
  const dueDsa = DSA_PROBLEMS.filter((p) => {
    const prog = progressMap[p.id];
    return prog?.next_review_at && prog.next_review_at <= todayISO && !existingLinked.has(p.id);
  });
  for (const prob of dueDsa.slice(0, 2)) {
    if (remaining < 15 && generated.length > 0) break;
    generated.push({
      id: `task_${prob.id}_${todayISO}`,
      title: `Review (SM-2): ${prob.title} [${prob.pattern}]`,
      track: "DSA",
      est_minutes: 20,
      linked_item_id: prob.id,
      linked_url: prob.leetcodeUrl,
      scheduled_date: todayISO,
      done: false,
      deferred_count: 0,
    });
    existingLinked.add(prob.id);
    remaining -= 20;
  }

  // 2. Next uncompleted DSA problem(s)
  const nextDsa = DSA_PROBLEMS.filter((p) => {
    const st = progressMap[p.id]?.status || "todo";
    return st !== "done" && !existingLinked.has(p.id);
  }).sort((a, b) => targetPhaseOrder.indexOf(a.phase) - targetPhaseOrder.indexOf(b.phase));

  const dsaLimit = capacity.mode === "exam_day" || capacity.mode === "day_before_exam" ? 1 : 2;
  for (const prob of nextDsa.slice(0, dsaLimit)) {
    if (remaining < 15 && generated.length > 0) break;
    const est = prob.difficulty === "Easy" ? 25 : prob.difficulty === "Medium" ? 35 : 45;
    generated.push({
      id: `task_${prob.id}_${todayISO}`,
      title: `Solve DSA: ${prob.title} (${prob.difficulty})`,
      track: "DSA",
      est_minutes: est,
      linked_item_id: prob.id,
      linked_url: prob.leetcodeUrl,
      scheduled_date: todayISO,
      done: false,
      deferred_count: 0,
    });
    existingLinked.add(prob.id);
    remaining -= est;
  }

  // 3. On exam/day-before, stop at 30-45m (optionally 1 light CS Core review)
  if (capacity.mode === "exam_day" || capacity.mode === "day_before_exam") {
    return generated.slice(0, 1);
  }

  // 4. Next Python Mastery exercise
  if (remaining >= 20) {
    const nextPy = PYTHON_EXERCISES.filter((ex) => {
      const st = progressMap[ex.id]?.status || "todo";
      return st !== "done" && !existingLinked.has(ex.id);
    }).sort((a, b) => targetPhaseOrder.indexOf(a.phase) - targetPhaseOrder.indexOf(b.phase))[0];

    if (nextPy) {
      generated.push({
        id: `task_${nextPy.id}_${todayISO}`,
        title: `Python Drill: ${nextPy.title}`,
        track: "Python",
        est_minutes: nextPy.estMinutes,
        linked_item_id: nextPy.id,
        linked_url: nextPy.url,
        scheduled_date: todayISO,
        done: false,
        deferred_count: 0,
      });
      existingLinked.add(nextPy.id);
      remaining -= nextPy.estMinutes;
    }
  }

  // 5. Next Roadmap topics (AI/ML, Full-Stack/QueryGuard, CS Core, FDE)
  const pendingRoadmap = ROADMAP_TOPICS.filter((rm) => {
    const st = progressMap[rm.id]?.status || "todo";
    return st !== "done" && !existingLinked.has(rm.id);
  }).sort((a, b) => targetPhaseOrder.indexOf(a.phase) - targetPhaseOrder.indexOf(b.phase));

  for (const rm of pendingRoadmap) {
    if (remaining < 25) break;
    const track: DailyTask["track"] =
      rm.pillar === "AI/ML & PyTorch" || rm.pillar === "QueryGuard Flagship" || rm.pillar === "Modern AI Tooling & MCP"
        ? "AI/ML"
        : rm.pillar === "FDE & Open-Source"
          ? "FDE"
          : "SWE";
    generated.push({
      id: `task_${rm.id}_${todayISO}`,
      title: `${rm.pillar}: ${rm.title}`,
      track,
      est_minutes: rm.estMinutes,
      linked_item_id: rm.id,
      linked_url: rm.resourceUrl,
      scheduled_date: todayISO,
      done: false,
      deferred_count: 0,
    });
    existingLinked.add(rm.id);
    remaining -= rm.estMinutes;
    if (generated.length >= 5) break;
  }

  return generated;
}
