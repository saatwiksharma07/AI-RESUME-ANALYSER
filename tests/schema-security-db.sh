#!/usr/bin/env bash
# Run only against the disposable PostgreSQL service provided by CI.
set -euo pipefail
export PGPASSWORD="${PGPASSWORD:-rate-limit-local-test}"
CONNECT=(psql -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -At)

"${CONNECT[@]}" <<'SQL'
do $$
begin
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end
$$;
SQL

"${CONNECT[@]}" -f database/schema.sql > /dev/null
# Running the schema twice must not break an existing deployment.
"${CONNECT[@]}" -f database/schema.sql > /dev/null

"${CONNECT[@]}" <<'SQL'
do $$
declare
  table_name text;
begin
  foreach table_name in array array['users','auth_sessions','linkedin_connections','analysis_history']
  loop
    if not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = table_name and c.relrowsecurity)
    then
      raise exception 'SECURITY FAILURE: RLS not enabled on public.%', table_name;
    end if;
    if not has_table_privilege('service_role', format('public.%I', table_name), 'SELECT,INSERT,UPDATE,DELETE')
    then
      raise exception 'SECURITY FAILURE: service role is missing required table access on public.%', table_name;
    end if;
    if has_table_privilege('anon', format('public.%I', table_name), 'SELECT,INSERT,UPDATE,DELETE')
      or has_table_privilege('authenticated', format('public.%I', table_name), 'SELECT,INSERT,UPDATE,DELETE')
    then
      raise exception 'SECURITY FAILURE: browser role can access public.%', table_name;
    end if;
  end loop;
  if exists (select 1 from pg_policies where schemaname='public'
    and tablename in ('users','auth_sessions','linkedin_connections','analysis_history'))
  then
    raise exception 'SECURITY FAILURE: unexpected browser-facing policies';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.analysis_history'::regclass and contype='f' and confdeltype='c'
  ) then
    raise exception 'SECURITY FAILURE: analysis history must cascade when its owning user is deleted';
  end if;
end
$$;
SQL
echo "GO RESUME PostgreSQL base schema RLS and privilege checks: PASS"
