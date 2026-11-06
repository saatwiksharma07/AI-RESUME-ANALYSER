-- GO RESUME opt-in email verification and recovery; install in staging first.
-- Existing accounts are grandfathered in once. New accounts created with OTP
-- enabled explicitly insert email_verified_at = NULL until code confirmation.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='users' and column_name='email_verified_at'
  ) then
    alter table public.users add column email_verified_at timestamptz default now();
    -- Existing accounts and legacy signups remain usable during rollout.
    update public.users set email_verified_at = created_at where email_verified_at is null;
  end if;
end
$$;

create table if not exists public.go_resume_email_challenges (
  email text not null,
  purpose text not null check (purpose in ('signup', 'reset')),
  user_id uuid not null references public.users(id) on delete cascade,
  code_hash text not null check (code_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  resend_after timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  window_started_at timestamptz not null,
  sends_in_window integer not null default 1,
  consumed_at timestamptz,
  primary key (email, purpose)
);
create index if not exists go_resume_email_challenges_user_idx
  on public.go_resume_email_challenges (user_id);

alter table public.go_resume_email_challenges enable row level security;
revoke all on public.go_resume_email_challenges from public, anon, authenticated;
grant select, insert, update, delete on public.go_resume_email_challenges to service_role;

-- Atomic send cooldown: at most once per minute and five times per hour
-- per account per purpose, across all serverless instances.
create or replace function public.issue_go_resume_email_challenge(
  p_email text, p_user_id uuid, p_purpose text, p_code_hash text
)
returns boolean
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_inserted boolean;
begin
  if p_purpose not in ('signup','reset')
     or p_email is null or length(p_email) > 254
     or p_email <> lower(trim(p_email))
     or p_code_hash !~ '^[a-f0-9]{64}$'
     or not exists (
       select 1 from public.users
       where id = p_user_id and email = p_email
       and ((p_purpose = 'signup' and email_verified_at is null)
          or (p_purpose = 'reset' and email_verified_at is not null))
     )
  then
    return false;
  end if;

  insert into public.go_resume_email_challenges as challenge
    (email, purpose, user_id, code_hash, expires_at, resend_after,
     window_started_at, sends_in_window, attempts, consumed_at)
  values
    (p_email, p_purpose, p_user_id, p_code_hash,
     v_now + interval '10 minutes', v_now + interval '60 seconds',
     v_now, 1, 0, null)
  on conflict (email, purpose) do update
    set user_id = excluded.user_id,
        code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        resend_after = excluded.resend_after,
        attempts = 0,
        consumed_at = null,
        window_started_at = case
          when challenge.window_started_at <= v_now - interval '1 hour'
          then v_now else challenge.window_started_at end,
        sends_in_window = case
          when challenge.window_started_at <= v_now - interval '1 hour'
          then 1 else challenge.sends_in_window + 1 end
    where challenge.resend_after <= v_now
      and (challenge.window_started_at <= v_now - interval '1 hour'
           or challenge.sends_in_window < 5)
  returning true into v_inserted;
  return coalesce(v_inserted, false);
end;
$$;

-- Verify and apply account transition in the SAME database transaction.
-- A wrong code consumes an attempt; a correct code is single-use.
-- Password reset invalidates ALL existing sessions for that user.
create or replace function public.finish_go_resume_email_challenge(
  p_email text, p_purpose text, p_code_hash text, p_password_hash text default null
)
returns boolean
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_challenge public.go_resume_email_challenges%rowtype;
begin
  if p_email is null or p_purpose not in ('signup','reset')
    or p_code_hash !~ '^[a-f0-9]{64}$' then return false; end if;

  select * into v_challenge from public.go_resume_email_challenges
    where email = p_email and purpose = p_purpose for update;
  if not found or v_challenge.consumed_at is not null
    or v_challenge.expires_at <= v_now or v_challenge.attempts >= 5
  then return false; end if;

  if v_challenge.code_hash <> p_code_hash then
    update public.go_resume_email_challenges
      set attempts = attempts + 1
      where email = p_email and purpose = p_purpose;
    return false;
  end if;

  if p_purpose = 'signup' then
    update public.users set email_verified_at = v_now, updated_at = v_now
      where id = v_challenge.user_id and email = p_email
        and email_verified_at is null;
  else
    if p_password_hash is null or
       p_password_hash !~ '^scrypt[$][a-f0-9]{32}[$][a-f0-9]{128}$'
    then return false; end if;
    update public.users set password_hash = p_password_hash, updated_at = v_now
      where id = v_challenge.user_id and email = p_email
        and email_verified_at is not null;
    delete from public.auth_sessions where user_id = v_challenge.user_id;
  end if;

  if not found and p_purpose = 'signup' then return false; end if;
  update public.go_resume_email_challenges set consumed_at = v_now
    where email = p_email and purpose = p_purpose;
  return true;
end;
$$;

revoke all on function public.issue_go_resume_email_challenge(text,uuid,text,text)
  from public, anon, authenticated;
revoke all on function public.finish_go_resume_email_challenge(text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.issue_go_resume_email_challenge(text,uuid,text,text)
  to service_role;
grant execute on function public.finish_go_resume_email_challenge(text,text,text,text)
  to service_role;
