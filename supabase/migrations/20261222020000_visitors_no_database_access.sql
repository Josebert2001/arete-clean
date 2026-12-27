-- Signed-out visitors get no access to the database at all.
-- Run manually in the Supabase SQL editor, any time after the other files.
-- Idempotent: safe to re-run. Works with the frontend from before or after it.
--
-- The app never reads or writes the database for a signed-out visitor, yet
-- Supabase's defaults let the public key that ships in the page call every
-- function and address every table. Each one then has to refuse by itself.
-- This takes the permission away, so one forgotten check in a future function
-- or table rule is no longer open to the whole internet.
--
-- Signed-in users and the server keep exactly what they had.
BEGIN;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

DO $$
DECLARE
  v_fn   REGPROCEDURE;
  v_role TEXT;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.prokind = 'f'
      AND pg_has_role(current_user, p.proowner, 'USAGE')
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
      -- Functions that belong to an extension are not ours to change.
      AND NOT EXISTS (SELECT 1 FROM pg_depend d
                      WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
  LOOP
    -- Whoever could call it only through PUBLIC keeps it by name.
    FOREACH v_role IN ARRAY ARRAY['authenticated', 'service_role'] LOOP
      IF has_function_privilege(v_role, v_fn, 'EXECUTE') THEN
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', v_fn, v_role);
      END IF;
    END LOOP;
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', v_fn);
  END LOOP;
END $$;

-- New tables and functions start closed to visitors too. A new function is
-- still open to PUBLIC, so its migration must REVOKE ... FROM PUBLIC;
-- supabase/tests/permission_guard.sql fails when one forgets.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

COMMIT;

NOTIFY pgrst, 'reload schema';
