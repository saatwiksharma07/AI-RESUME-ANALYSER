-- GO RESUME: install in Supabase SQL Editor BEFORE enabling
-- GO_RESUME_RATE_LIMIT_ENABLED=true on Vercel.
-- This migration is idempotent and does not modify account or history data.
--
-- Counters are shared across all Vercel instances, atomic under concurrency,
-- and hold HMAC-SHA256 hashes rather than email addresses, user IDs or IPs.

create table if not exists public.api_rate_limits (
  bucket text not null,
  subject_hash text not null check (subject_hash ~ '^[a-f0-9]{64}$'),
  window_id bigint not null,
  hits integer not null check (hits > 0),
  expires_at timestamptz not null,
  primary key (bucket, subject_hash, window_id)
);
create index if not exists api_rate_limits_expiry_idx
  on public.api_rate_limits (expires_at);

alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;
-- Only the server's service-role key is allowed to use this counter table.
grant select, insert, update, delete on public.api_rate_limits to service_role;

create or replace function public.consume_go_resume_rate_limit(
  p_bucket text,
  p_subject_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, retry_after_seconds integer)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  current_time timestamptz := clock_timestamp();
  start_epoch bigint;
  window_id_value bigint;
  hit_count integer;
  remaining_seconds integer;
begin
  if p_bucket not in ('auth-ip', 'auth-email', 'ai-user', 'ai-ip', 'ml-user')
    or p_subject_hash !~ '^[a-f0-9]{64}$'
    or p_limit < 1 or p_limit > 10000
    or p_window_seconds < 10 or p_window_seconds > 86400
  then
    raise exception 'Invalid rate limit parameters' using errcode='22023';
  end if;

  start_epoch := floor(extract(epoch from current_time) / p_window_seconds)::bigint * p_window_seconds;
  window_id_value := start_epoch;

  -- Atomic INSERT ON CONFLICT avoids SELECT-then-UPDATE races.
  insert into public.api_rate_limits(bucket, subject_hash, window_id, hits, expires_at)
  values (
    p_bucket, p_subject_hash, window_id_value, 1,
    to_timestamp(start_epoch + p_window_seconds)
  )
  on conflict(bucket, subject_hash, window_id)
  do update set hits = least(public.api_rate_limits.hits + 1, p_limit + 1)
  returning public.api_rate_limits.hits into hit_count;

  remaining_seconds := greatest(1, ceil(extract(epoch from
    (to_timestamp(start_epoch + p_window_seconds) - current_time)))::integer);

  -- A bounded percentage of calls cleans up expired counter rows.
  -- No user PII or resume contents are stored in these rows.
  if random() < 0.01 then
    delete from public.api_rate_limits
    where expires_at < current_time - interval '1 hour';
  end if;

  return query select (hit_count <= p_limit),
    greatest(0, p_limit - hit_count),
    case when hit_count > p_limit then remaining_seconds else 0 end;
end
$$;

-- Do not grant execution of the SECURITY DEFINER RPC to anonymous browser
-- roles. The Vercel server calls it with SUPABASE_SECRET_KEY (service role).
revoke all on function public.consume_go_resume_rate_limit(text,text,integer,integer)
  from public, anon, authenticated;
grant execute on function public.consume_go_resume_rate_limit(text,text,integer,integer)
  to service_role;
