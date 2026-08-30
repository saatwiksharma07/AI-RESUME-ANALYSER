-- GO RESUME — one-time migration for analysis history
-- Run this in the Supabase SQL editor after the existing schema is installed.

create table if not exists public.analysis_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  file_name text not null default 'Resume.pdf' check (char_length(file_name) between 1 and 255),
  resume_score integer not null default 0 check (resume_score between 0 and 100),
  career_profile_score integer not null default 0 check (career_profile_score between 0 and 100),
  job_match_score integer check (job_match_score between 0 and 100),
  report_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists analysis_history_user_created_idx
  on public.analysis_history(user_id, created_at desc);

alter table public.analysis_history enable row level security;
