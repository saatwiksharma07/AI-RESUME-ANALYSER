-- GO RESUME persistent authentication + analysis history schema
-- Run this once in the Supabase SQL editor.

create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.auth_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists auth_sessions_token_hash_idx on public.auth_sessions(token_hash);
create index if not exists auth_sessions_user_id_idx on public.auth_sessions(user_id);
create index if not exists auth_sessions_expires_at_idx on public.auth_sessions(expires_at);

-- One compact snapshot per completed analysis. Raw resume text is intentionally
-- not persisted here; only useful report metadata and scores are stored.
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

-- Keep these tables inaccessible from the browser. The Vercel API uses the
-- Supabase server key, so RLS is enabled with no public policies.
alter table public.users enable row level security;
alter table public.auth_sessions enable row level security;
alter table public.analysis_history enable row level security;

-- Remove expired sessions periodically from the SQL editor or a scheduled job.
-- delete from public.auth_sessions where expires_at < now();
