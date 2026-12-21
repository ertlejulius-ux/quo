#!/usr/bin/env bash
# Runs migration + seed + tests on a fresh local Postgres database.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres ./supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."

DB=quo_test
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -q -v ON_ERROR_STOP=1 -d $DB -f tests/00_supabase_stub.sql
for f in migrations/*.sql; do
  psql -q -v ON_ERROR_STOP=1 -d $DB -f "$f"
done
psql -q -v ON_ERROR_STOP=1 -d $DB -f seed.sql
for f in tests/[0-9][0-9]_*_test.sql; do
  psql -v ON_ERROR_STOP=1 -d $DB -f "$f"
done
echo "ALL TESTS PASSED"
