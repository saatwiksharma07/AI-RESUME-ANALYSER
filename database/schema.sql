-- GO RESUME persistent authentication schema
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

-- Keep these tables inaccessible from the browser. The Vercel API uses the
-- Supabase service-role key server-side, so RLS is enabled with no public policies.
alter table public.users enable row level security;
alter table public.auth_sessions enable row level security;

-- Remove expired sessions periodically from the SQL editor or a scheduled job.
-- delete from public.auth_sessions where expires_at < now();
