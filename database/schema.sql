-- GO RESUME persistent authentication + LinkedIn connection + analysis history schema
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

-- Exactly one GO RESUME account owns a given LinkedIn identity.
-- The LinkedIn subject (sub) is the stable OpenID Connect identity key.
create table if not exists public.linkedin_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  linkedin_sub text not null unique,
  linkedin_name text not null default '',
  linkedin_given_name text not null default '',
  linkedin_family_name text not null default '',
  linkedin_email text not null default '',
  linkedin_picture text not null default '',
  linkedin_locale jsonb,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists linkedin_connections_sub_idx on public.linkedin_connections(linkedin_sub);
create index if not exists linkedin_connections_user_id_idx on public.linkedin_connections(user_id);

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

alter table public.users enable row level security;
alter table public.auth_sessions enable row level security;
alter table public.linkedin_connections enable row level security;
alter table public.analysis_history enable row level security;

-- Supabase may not automatically expose newly created tables to its Data API.
-- GO RESUME's Vercel endpoints use the server-only service-role key and
-- enforce per-user ownership in handlers, so grant the API access needed
-- to that role exclusively. Browser roles must not read account/history data.
revoke all on public.users, public.auth_sessions, public.linkedin_connections,
  public.analysis_history from anon, authenticated;
grant select, insert, update, delete on public.users, public.auth_sessions,
  public.linkedin_connections, public.analysis_history to service_role;

-- No policies exist for anon/authenticated: only server-side API calls are allowed.
-- Never ship the service-role key to the browser.
