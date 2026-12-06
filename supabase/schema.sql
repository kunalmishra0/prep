-- Prep HQ — Supabase Schema (Personal Open App)
-- Run this once in your Supabase SQL Editor.

create table if not exists public.item_progress (
  item_id text primary key,
  kind text not null check (kind in ('dsa', 'python', 'roadmap')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done', 'revisit')),
  notes text not null default '',
  repetitions integer not null default 0,
  interval_days integer not null default 1,
  easiness_factor double precision not null default 2.5,
  next_review_at date,
  last_reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_tasks (
  id text primary key,
  title text not null,
  track text not null check (track in ('DSA', 'Python', 'AI/ML', 'SWE', 'FDE', 'Apps')),
  est_minutes integer not null default 30,
  linked_item_id text,
  linked_url text,
  scheduled_date date not null default current_date,
  done boolean not null default false,
  deferred_count integer not null default 0,
  calendar_event_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.resources (
  id text primary key,
  title text not null,
  url text not null,
  tier text not null default 'A' check (tier in ('S', 'A', 'B', 'Pause')),
  track text not null check (track in ('Shared', 'DSA', 'Python', 'AI/ML', 'SWE', 'FDE', 'Jobs')),
  category text not null,
  why text not null default '',
  status text not null default 'To Start' check (status in ('To Start', 'In Progress', 'Completed')),
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id text primary key,
  company text not null,
  role_title text not null,
  track text not null check (track in ('AI/ML', 'SWE', 'FDE')),
  source text not null default 'Manual',
  url text not null default '',
  status text not null default 'Wishlist' check (status in ('Wishlist', 'Applied', 'Referral Sent', 'OA', 'Interview', 'Offer', 'Rejected')),
  notes text not null default '',
  applied_at date,
  updated_at timestamptz not null default now()
);

create table if not exists public.study_logs (
  id text primary key,
  date date not null default current_date,
  track text not null,
  minutes integer not null,
  note text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.job_feed_cache (
  id text primary key,
  title text not null,
  company text not null,
  location text not null default 'India / Remote',
  source text not null,
  url text not null,
  posted_at text not null default '',
  summary text not null default '',
  tags text[] not null default '{}',
  fetched_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  id text primary key default 'default',
  ats_watch_list jsonb not null default '[]'::jsonb,
  exam_dates jsonb not null default '[]'::jsonb,
  dismissed_jobs jsonb not null default '[]'::jsonb,
  dismissed_resources jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Open access policies (personal single-user dashboard, no login)
alter table public.item_progress enable row level security;
alter table public.daily_tasks enable row level security;
alter table public.resources enable row level security;
alter table public.applications enable row level security;
alter table public.study_logs enable row level security;
alter table public.job_feed_cache enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "open_all_item_progress" on public.item_progress;
create policy "open_all_item_progress" on public.item_progress for all using (true) with check (true);

drop policy if exists "open_all_daily_tasks" on public.daily_tasks;
create policy "open_all_daily_tasks" on public.daily_tasks for all using (true) with check (true);

drop policy if exists "open_all_resources" on public.resources;
create policy "open_all_resources" on public.resources for all using (true) with check (true);

drop policy if exists "open_all_applications" on public.applications;
create policy "open_all_applications" on public.applications for all using (true) with check (true);

drop policy if exists "open_all_study_logs" on public.study_logs;
create policy "open_all_study_logs" on public.study_logs for all using (true) with check (true);

drop policy if exists "open_all_job_feed_cache" on public.job_feed_cache;
create policy "open_all_job_feed_cache" on public.job_feed_cache for all using (true) with check (true);

drop policy if exists "open_all_user_settings" on public.user_settings;
create policy "open_all_user_settings" on public.user_settings for all using (true) with check (true);
