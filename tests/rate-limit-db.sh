#!/usr/bin/env bash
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
"${CONNECT[@]}" -f database/rate-limits.sql > /dev/null
# Idempotent migration check.
"${CONNECT[@]}" -f database/rate-limits.sql > /dev/null

hash="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
call_rpc() {
  "${CONNECT[@]}" -c "select allowed, remaining, retry_after_seconds from public.consume_go_resume_rate_limit('auth-email', '$hash', 2, 600);"
}
first=$(call_rpc)
second=$(call_rpc)
third=$(call_rpc)
[[ "$first" == "t|1|0" ]] || { echo "First request unexpected: $first"; exit 1; }
[[ "$second" == "t|0|0" ]] || { echo "Second request unexpected: $second"; exit 1; }
[[ "$third" == f\|0\|* ]] || { echo "Expected denial, got $third"; exit 1; }

# Concurrent updates must serialize correctly across independent DB clients.
concurrent_hash="bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
output=$(mktemp)
for n in $(seq 1 25); do
  (
    "${CONNECT[@]}" -c "select allowed from public.consume_go_resume_rate_limit('ai-user', '$concurrent_hash', 5, 60);" >> "$output"
  ) &
done
wait
allowed=$(grep -c '^t$' "$output" || true)
[[ "$allowed" == "5" ]] || { echo "Race in limiter: $allowed calls allowed, expected exactly 5"; exit 1; }
hits=$("${CONNECT[@]}" -c "select hits from public.api_rate_limits where bucket='ai-user' and subject_hash='$concurrent_hash';")
[[ "$hits" == "6" ]] || { echo "Expected counter cap at 6, got $hits"; exit 1; }
rm -f "$output"

# Browser roles must not invoke privileged function.
if "${CONNECT[@]}" -c "set role anon; select allowed from public.consume_go_resume_rate_limit('auth-email','$hash', 2, 600);" >/dev/null 2>&1; then
  echo "SECURITY FAILURE: anon executed limiter RPC"; exit 1
fi
if "${CONNECT[@]}" -c "set role authenticated; select allowed from public.consume_go_resume_rate_limit('auth-email','$hash', 2, 600);" >/dev/null 2>&1; then
  echo "SECURITY FAILURE: browser role executed limiter RPC"; exit 1
fi

echo "GO RESUME PostgreSQL atomic rate limit and privilege checks: PASS"
