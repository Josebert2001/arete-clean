#!/usr/bin/env bash
# Builds a throwaway database from every migration, in order, then runs each
# permission test in this folder against it. CI runs it on every push.
#
#   PGHOST=... PGUSER=... supabase/tests/run.sh
#
# It DROPS and recreates the database named below, so point it only at a local
# Postgres, never at a Supabase project.
set -euo pipefail
cd "$(dirname "$0")"

DB=arete_permission_tests
case "${PGHOST:-}" in
  ''|/*|localhost|127.0.0.1) ;;
  *) echo "Refusing to run against ${PGHOST}: local Postgres only." >&2; exit 1 ;;
esac
export PGOPTIONS='-c client_min_messages=warning'
run() { psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f "$1" > /dev/null; }

psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB" \
  -c "ALTER DATABASE $DB SET search_path = public, extensions"
run setup/supabase_stub.sql
run setup/first_tables.sql
for file in ../migrations/*.sql; do
  run "$file" || { echo "FAILED migration $(basename "$file")" >&2; exit 1; }
done
run ../seed/catalogue_courses.sql

failed=0
for file in *.sql; do
  if run "$file"; then echo "ok      $file"; else echo "FAILED  $file" >&2; failed=1; fi
done
exit "$failed"
