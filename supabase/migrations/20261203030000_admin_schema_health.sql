-- --- Database setup check for /admin -------------------------------------------
-- Run manually in the Supabase SQL editor. Idempotent: safe to re-run.
-- Requires 20260924000000_attendance_admin.sql (is_admin()).
--
-- WHY: every migration here is applied by hand, and nothing records which ones
-- have run. Several protections fail OPEN when their migration is missing (the
-- per-student AI and upload limits are skipped if consume_rate_limit() does not
-- exist), so a skipped file is invisible until something goes wrong.
--
-- HOW: the list of what each migration should have created lives in the app,
-- in src/data/schemaManifest.js, so adding a migration needs no change here.
-- The admin page sends that list; this function only answers, for each item,
-- whether it exists. It reads the catalogue and changes nothing.
--
-- WHO: admins only. Anyone else gets no rows. The answer describes the schema,
-- not anyone's data, but there is no reason to hand it to students.

CREATE OR REPLACE FUNCTION public.admin_schema_check(p_checks JSONB)
RETURNS TABLE (idx INTEGER, present BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
DECLARE
  v_item  JSONB;
  v_i     INTEGER := 0;
  v_kind  TEXT;
  v_ok    BOOLEAN;
BEGIN
  IF NOT public.is_admin() THEN RETURN; END IF;
  IF p_checks IS NULL OR jsonb_typeof(p_checks) <> 'array' OR jsonb_array_length(p_checks) > 500 THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_checks) LOOP
    v_kind := v_item ->> 'kind';
    v_ok := FALSE;
    -- A malformed item, or a schema this project does not have (storage on a
    -- plain Postgres), answers "not present" instead of failing the whole list.
    BEGIN
      IF v_kind = 'function' THEN
        v_ok := EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                        WHERE n.nspname = 'public' AND p.proname = v_item ->> 'name');
      ELSIF v_kind = 'relation' THEN
        v_ok := to_regclass(v_item ->> 'name') IS NOT NULL;
      ELSIF v_kind = 'column' OR v_kind = 'nullable' THEN
        v_ok := EXISTS (SELECT 1 FROM pg_attribute a
                        WHERE a.attrelid = to_regclass(v_item ->> 'table')
                          AND a.attname = v_item ->> 'column'
                          AND a.attnum > 0 AND NOT a.attisdropped
                          AND (v_kind = 'column' OR NOT a.attnotnull));
      ELSIF v_kind = 'policy' THEN
        v_ok := EXISTS (SELECT 1 FROM pg_policy pol
                        WHERE pol.polrelid = to_regclass(v_item ->> 'table')
                          AND pol.polname = v_item ->> 'name');
      ELSIF v_kind = 'constraint' THEN
        v_ok := EXISTS (SELECT 1 FROM pg_constraint c
                        WHERE c.conrelid = to_regclass(v_item ->> 'table')
                          AND c.conname = v_item ->> 'name');
      ELSIF v_kind = 'no_privilege' THEN
        -- Present means the privilege has been taken away, on the table or on
        -- any of its columns.
        v_ok := NOT has_any_column_privilege(v_item ->> 'role', (v_item ->> 'table')::regclass,
                                             v_item ->> 'privilege');
      ELSIF v_kind = 'bucket_private' THEN
        EXECUTE 'SELECT EXISTS (SELECT 1 FROM storage.buckets WHERE id = $1 AND NOT public)'
          INTO v_ok USING v_item ->> 'bucket';
      ELSIF v_kind = 'source' THEN
        -- For a migration that only rewrites a function's body: the phrase must
        -- appear in the version the database is running now.
        v_ok := EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                        WHERE n.nspname = 'public' AND p.proname = v_item ->> 'name'
                          AND position(v_item ->> 'snippet' IN p.prosrc) > 0);
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_ok := FALSE;
    END;
    idx := v_i;
    present := coalesce(v_ok, FALSE);
    RETURN NEXT;
    v_i := v_i + 1;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.admin_schema_check(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_schema_check(JSONB) TO authenticated;

NOTIFY pgrst, 'reload schema';
