export type ItemStatus = "todo" | "in_progress" | "done" | "revisit";
export type Difficulty = "Easy" | "Medium" | "Hard";

export interface DSAProblem {
  id: string;
  title: string;
  pattern: string;
  difficulty: Difficulty;
  leetcodeUrl: string;
  explanationUrl: string;
  explanationLabel: string;
  sourceSheets: string[];
  pythonTip: string;
  phase: "Dec" | "Jan" | "Feb";
}

export type PythonLevel = "Foundation" | "Intermediate" | "Production";

export interface PythonExercise {
  id: string;
  title: string;
  module: string;
  level: PythonLevel;
  order: number;
  platform: string;
  url: string;
  referenceUrl?: string;
  altTitle?: string;
  altUrl?: string;
  estMinutes: number;
  summary: string;
  customPrompt?: string;
  acceptanceChecks?: string[];
  prerequisites?: string[];
}

export type RoadmapPillar =
  | "AI/ML & PyTorch"
  | "Full-Stack & Backend"
  | "Modern AI Tooling & MCP"
  | "QueryGuard Flagship"
  | "CS Core"
  | "FDE & Open-Source";

export interface RoadmapTopic {
  id: string;
  pillar: RoadmapPillar;
  module: string;
  order: number;
  title: string;
  summary: string;
  resourceTitle: string;
  resourceUrl: string;
  altResourceTitle?: string;
  altResourceUrl?: string;
  estMinutes: number;
  prerequisites?: string[];
  stage: "foundation" | "core" | "advanced";
}

export interface ItemProgress {
  item_id: string;
  kind: "dsa" | "python" | "roadmap";
  status: ItemStatus;
  notes: string;
  repetitions: number;
  interval_days: number;
  easiness_factor: number;
  next_review_at: string | null;
  last_reviewed_at: string | null;
  updated_at?: string | null;
}

export interface DailyTask {
  id: string;
  title: string;
  track: "DSA" | "Python" | "AI/ML" | "SWE" | "FDE" | "Apps";
  est_minutes: number;
  linked_item_id?: string | null;
  linked_url?: string | null;
  scheduled_date: string;
  done: boolean;
  deferred_count: number;
  calendar_event_id?: string | null;
}

export interface ResourceItem {
  id: string;
  title: string;
  url: string;
  tier?: "S" | "A" | "B" | "Pause";
  track: "Shared" | "DSA" | "Python" | "AI/ML" | "SWE" | "FDE" | "Jobs";
  category: string;
  why: string;
  status: "To Start" | "In Progress" | "Completed";
  is_custom?: boolean;
}

export interface ApplicationItem {
  id: string;
  company: string;
  role_title: string;
  track: "AI/ML" | "SWE" | "FDE";
  source: string;
  url: string;
  status: "Wishlist" | "Applied" | "Referral Sent" | "OA" | "Interview" | "Offer" | "Rejected";
  notes: string;
  applied_at: string | null;
}

export interface StudyLog {
  id: string;
  date: string;
  track: string;
  minutes: number;
  note: string;
  created_at?: string;
}

export interface StopwatchState {
  accumulatedMs: number;
  segmentStartMs: number | null;
  lastTickMs: number | null;
  running: boolean;
  track: DailyTask["track"];
  note: string;
}

export interface JobFeedItem {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  url: string;
  posted_at: string;
  summary: string;
  tags: string[];
  workMode?: "India" | "Global Remote";
  roleType?: "Internship" | "Student / Grad 2028";
  unpaid?: boolean;
  linkStatus?: "verified" | "unverified_auth";
}

export interface ExamDateEntry {
  date: string;
  label: string;
  type: "practical" | "exam";
}

export interface ATSWatchTarget {
  company: string;
  provider: "greenhouse" | "lever" | "ashby";
  slug: string;
}

export interface CalendarEventSummary {
  id: string;
  summary: string;
  start: string;
  end: string;
  allDay: boolean;
  durationMinutes: number;
}
