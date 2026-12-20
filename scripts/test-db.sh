#!/usr/bin/env bash
# Runs the database tests against a throwaway Postgres server.
#   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres scripts/test-db.sh
# For each file in db/tests/ it builds a fresh database called tutorlane_test: the Supabase
# stand-in, every migration in order, then the shared fixtures. Files never share state.
# Never point this at a Supabase project: it drops and recreates tutorlane_test.
set -euo pipefail
cd "$(dirname "$0")/.."

ADMIN_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/postgres}"
TEST_DB=tutorlane_test
TEST_URL="${TEST_DATABASE_URL:-${ADMIN_URL%/*}/${TEST_DB}}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

fresh_db() {
  local m
  "${PSQL[@]}" "$ADMIN_URL" -c "drop database if exists ${TEST_DB} with (force)" -c "create database ${TEST_DB}" 2>/dev/null
  "${PSQL[@]}" "$TEST_URL" -f db/supabase-shim.sql
  for m in supabase/migrations/*.sql; do
    "${PSQL[@]}" "$TEST_URL" -f "$m"
  done
  "${PSQL[@]}" "$TEST_URL" -f db/tests/_setup.sql
}

passed=0
for f in db/tests/[0-9]*.sql; do
  echo "== ${f}"
  fresh_db
  out=$("${PSQL[@]}" "$TEST_URL" -f "$f" 2>&1) || { echo "$out" | grep -E 'ok - |FAIL|ERROR'; echo "FAILED in ${f}"; exit 1; }
  echo "$out" | sed -n 's/.*NOTICE:  ok - /  ok - /p'
  passed=$((passed + $(echo "$out" | grep -c 'NOTICE:  ok - ')))
done
echo "All ${passed} database checks passed."
