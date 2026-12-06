import { ItemProgress } from "@/types/prep";

export const SM2_GRADES = [
  { grade: 0, label: "0 · Blackout", hint: "No clue where to start" },
  { grade: 2, label: "2 · Missed", hint: "Wrong approach / needed solution" },
  { grade: 3, label: "3 · Hard", hint: "Solved with heavy struggle" },
  { grade: 4, label: "4 · Good", hint: "Right pattern after brief thought" },
  { grade: 5, label: "5 · Instant", hint: "Nailed optimal O() & edge cases" },
] as const;

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

/**
 * Computes next SM-2 spaced repetition interval and easiness factor.
 */
export function computeSM2(
  prev: Pick<ItemProgress, "repetitions" | "interval_days" | "easiness_factor">,
  quality: number
): {
  repetitions: number;
  interval_days: number;
  easiness_factor: number;
  next_review_at: string;
  status: "done" | "revisit";
} {
  const q = Math.max(0, Math.min(5, quality));
  const ef = Math.max(
    1.3,
    Number((prev.easiness_factor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2))
  );

  let repetitions = prev.repetitions;
  let interval_days = prev.interval_days;

  if (q < 3) {
    repetitions = 0;
    interval_days = 1;
  } else {
    if (repetitions === 0) interval_days = 1;
    else if (repetitions === 1) interval_days = 6;
    else interval_days = Math.round(interval_days * ef);
    repetitions += 1;
  }

  return {
    repetitions,
    interval_days,
    easiness_factor: ef,
    next_review_at: addDaysISO(getTodayISO(), interval_days),
    status: q < 3 ? "revisit" : "done",
  };
}

export function isDueForReview(nextReviewAt: string | null | undefined, today = getTodayISO()): boolean {
  if (!nextReviewAt) return false;
  return nextReviewAt <= today;
}
