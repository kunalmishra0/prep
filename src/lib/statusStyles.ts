import { ApplicationItem, Difficulty, ItemStatus } from "@/types/prep";

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  todo: "Todo",
  in_progress: "In Progress",
  revisit: "Revisit",
  done: "Done",
};

/**
 * Tasteful Notion-minimal muted status styling (strictly neutral, amber, sage green, warm rust — zero purple/blue).
 */
export function getItemStatusSelectClasses(status: ItemStatus): string {
  switch (status) {
    case "done":
      return "border-emerald-700/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300";
    case "in_progress":
      return "border-amber-700/30 bg-amber-500/12 text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300";
    case "revisit":
      return "border-rose-700/30 bg-rose-500/12 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300";
    case "todo":
    default:
      return "border-zinc-300 bg-zinc-100/70 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300";
  }
}

export function getItemStatusDotClasses(status: ItemStatus): string {
  switch (status) {
    case "done":
      return "bg-emerald-600 dark:bg-emerald-400";
    case "in_progress":
      return "bg-amber-600 dark:bg-amber-400";
    case "revisit":
      return "bg-rose-600 dark:bg-rose-400";
    case "todo":
    default:
      return "bg-zinc-400 dark:bg-zinc-500";
  }
}

export function getDifficultyBadgeClasses(difficulty: Difficulty): string {
  switch (difficulty) {
    case "Easy":
      return "border-emerald-700/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
    case "Medium":
      return "border-amber-700/25 bg-amber-500/10 text-amber-800 dark:text-amber-300";
    case "Hard":
      return "border-rose-700/25 bg-rose-500/10 text-rose-800 dark:text-rose-300";
  }
}

export function getApplicationStatusClasses(status: ApplicationItem["status"]): string {
  switch (status) {
    case "Offer":
    case "Interview":
      return "border-emerald-700/30 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300";
    case "OA":
    case "Applied":
    case "Referral Sent":
      return "border-amber-700/30 bg-amber-500/12 text-amber-800 dark:text-amber-300";
    case "Rejected":
      return "border-rose-700/30 bg-rose-500/12 text-rose-800 dark:text-rose-300";
    case "Wishlist":
    default:
      return "border-zinc-300 bg-zinc-100/70 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300";
  }
}

export function getResourceStatusClasses(status: "To Start" | "In Progress" | "Completed"): string {
  switch (status) {
    case "Completed":
      return "border-emerald-700/30 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300";
    case "In Progress":
      return "border-amber-700/30 bg-amber-500/12 text-amber-800 dark:text-amber-300";
    case "To Start":
    default:
      return "border-zinc-300 bg-zinc-100/70 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300";
  }
}
