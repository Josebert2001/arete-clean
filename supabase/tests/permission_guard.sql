-- Disposable migrated database only (see run.sh).
-- Rules every table, view and function in `public` must keep, whoever adds it.
-- Each failure names what broke the rule. Fix the migration; add to an
-- exception list here only when the item is meant to be open, and say why.
\set ON_ERROR_STOP on
DO $$
DECLARE
  v_bad TEXT;
BEGIN
  SELECT string_agg(relname, ', ') INTO v_bad FROM pg_class
  WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p') AND NOT relrowsecurity;
  ASSERT v_bad IS NULL, 'Row-level security is off on: ' || v_bad;

  SELECT string_agg(DISTINCT relname, ', ') INTO v_bad
  FROM pg_class c, unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) privilege
  WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm')
    AND has_table_privilege('anon', c.oid, privilege);
  ASSERT v_bad IS NULL, 'Signed-out visitors can reach: ' || v_bad;

  -- A view runs with its owner's rights, so writing through one skips the
  -- table's own rules.
  SELECT string_agg(DISTINCT relname, ', ') INTO v_bad
  FROM pg_class c, unnest(ARRAY['INSERT', 'UPDATE', 'DELETE']) privilege
  WHERE relnamespace = 'public'::regnamespace AND relkind IN ('v', 'm')
    AND has_table_privilege('authenticated', c.oid, privilege);
  ASSERT v_bad IS NULL, 'Students can write through the view: ' || v_bad;

  SELECT string_agg(tablename || ' / ' || policyname, ', ') INTO v_bad FROM pg_policies
  WHERE schemaname IN ('public', 'storage') AND cmd <> 'SELECT' AND permissive = 'PERMISSIVE'
    AND 'service_role' <> ALL (roles)
    AND (btrim(coalesce(with_check, qual)) = 'true' OR btrim(coalesce(qual, '')) = 'true');
  ASSERT v_bad IS NULL, 'A write rule lets everyone through: ' || v_bad;

  SELECT string_agg(tablename || ' / ' || policyname, ', ') INTO v_bad FROM pg_policies
  WHERE schemaname IN ('public', 'storage') AND cmd = 'SELECT' AND permissive = 'PERMISSIVE' AND btrim(qual) = 'true'
    AND tablename <> 'catalogue_courses'; -- the published course list
  ASSERT v_bad IS NULL, 'Every signed-in student can read every row of: ' || v_bad;

  -- Functions below run with their owner's rights (SECURITY DEFINER).
  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO v_bad FROM pg_proc p
  WHERE pronamespace = 'public'::regnamespace AND prosecdef
    AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(proconfig, '{}')) setting WHERE setting LIKE 'search_path=%');
  ASSERT v_bad IS NULL, 'No fixed search_path on: ' || v_bad;

  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO v_bad FROM pg_proc p
  WHERE pronamespace = 'public'::regnamespace AND prokind = 'f'
    AND has_function_privilege('anon', p.oid, 'EXECUTE')
    AND NOT EXISTS (SELECT 1 FROM pg_depend d
                    WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e');
  ASSERT v_bad IS NULL, 'Signed-out visitors can call (add REVOKE ALL ... FROM PUBLIC, anon): ' || v_bad;

  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO v_bad FROM pg_proc p
  WHERE pronamespace = 'public'::regnamespace AND prosecdef AND prorettype <> 'trigger'::regtype
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND prosrc !~* 'auth\.(uid|jwt)\(|\m(is_admin|is_staff|is_lecturer_of|is_rep_of|is_rep_for|is_aide_for|can_curate|can_run|assert_)\w*\('
    -- Used inside table rules. Each answers one yes/no or a count, no records.
    AND proname NOT IN ('is_admin_user', 'offering_has_class_sessions', 'held_sessions_count');
  ASSERT v_bad IS NULL, 'Never checks who is calling: ' || v_bad;
END $$;
