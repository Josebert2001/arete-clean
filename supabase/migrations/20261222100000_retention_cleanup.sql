-- Automatic deletion of old personal data. Replaces the commented proposal in
-- 20261103040000_retention_schedule.sql.
--
-- APPLYING THIS FILE DELETES NOTHING. It only installs the function.
--   Preview (counts, no change):  SELECT * FROM public.apply_arete_retention();
--   Delete (cannot be undone):    SELECT * FROM public.apply_arete_retention(true);
-- Nothing calls it with `true` until the owner schedules it (last lines).
--
-- WHY six months: article 49(3) of Nigeria's GAID 2025 ends storage six months
-- after the purpose is met where no law sets another period. Attendance serves
-- an academic session, taken to end on 31 December of its second year because
-- sessions run late.
--
-- Apply after the attendance, material_reports and tutorial_classes migrations.
-- Safe to re-run.

-- Counts only, kept as evidence that the cleanup ran. No personal data.
CREATE TABLE IF NOT EXISTS public.retention_runs (
  id     BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  counts JSONB       NOT NULL
);
ALTER TABLE public.retention_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.retention_runs FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.apply_arete_retention(p_delete BOOLEAN DEFAULT false)
RETURNS TABLE (item TEXT, rule TEXT, row_count BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_rates     TEXT[];
  v_feedback  UUID[];
  v_reports   UUID[];
  v_invites   UUID[];
  v_classes   UUID[];
  v_located   UUID[];
  v_loc_audit BIGINT[];
  v_offerings UUID[];
  v_sessions  UUID[];
  v_records   BIGINT;
  v_audit     BIGINT[];
BEGIN
  -- Choose the rows once. The preview counts these lists and the deletion
  -- works from the same lists, so the two cannot disagree.
  v_rates := ARRAY(SELECT bucket FROM rate_limits WHERE reset_at < now() - interval '7 days');
  v_feedback := ARRAY(SELECT id FROM feedback WHERE created_at < now() - interval '1 year');
  v_reports := ARRAY(SELECT id FROM material_reports WHERE resolved_at < now() - interval '6 months');
  v_invites := ARRAY(SELECT id FROM lecturer_invites
    WHERE status IN ('pending', 'revoked') AND expires_at < now() - interval '6 months');

  v_classes := ARRAY(SELECT c.id FROM tutorial_classes c
    WHERE c.closed_at < now() - interval '6 months'
       OR (c.closed_at IS NULL AND c.created_at < now() - interval '1 year'
           AND NOT EXISTS (SELECT 1 FROM class_events e
                            WHERE e.class_id = c.id AND e.created_at > now() - interval '1 year')
           AND NOT EXISTS (SELECT 1 FROM class_messages m
                            WHERE m.class_id = c.id AND m.created_at > now() - interval '1 year')
           AND NOT EXISTS (SELECT 1 FROM class_members s
                            WHERE s.class_id = c.id AND s.joined_at > now() - interval '1 year')));

  v_located := ARRAY(SELECT id FROM attendance_records
    WHERE (checkin_lat IS NOT NULL OR checkin_lng IS NOT NULL)
      AND marked_at < now() - interval '30 days');
  v_loc_audit := ARRAY(SELECT id FROM attendance_audit
    WHERE changed_at < now() - interval '30 days'
      AND (old_row ->> 'checkin_lat' IS NOT NULL OR old_row ->> 'checkin_lng' IS NOT NULL
        OR new_row ->> 'checkin_lat' IS NOT NULL OR new_row ->> 'checkin_lng' IS NOT NULL));

  -- A mistyped old session must not delete a course that is being taught now,
  -- hence the two "nothing recent" conditions.
  v_offerings := ARRAY(SELECT o.id FROM course_offerings o
    WHERE CASE WHEN o.academic_session ~ '^[0-9]{4}/[0-9]{4}$'
               THEN make_date(greatest(right(o.academic_session, 4)::INT, 1), 12, 31)
                    + interval '6 months' < now()
               ELSE false END
      AND o.created_at < now() - interval '6 months'
      AND NOT EXISTS (SELECT 1 FROM class_sessions s
                       WHERE s.offering_id = o.id AND s.held_on > current_date - interval '6 months'));
  v_sessions := ARRAY(SELECT id FROM class_sessions WHERE offering_id = ANY (v_offerings));
  SELECT count(*) INTO v_records FROM attendance_records WHERE session_id = ANY (v_sessions);
  -- attendance_audit has no foreign keys, so nothing cascades into it. The last
  -- condition catches logs of courses that were deleted by hand earlier.
  v_audit := ARRAY(SELECT a.id FROM attendance_audit a
    WHERE a.session_id = ANY (v_sessions) OR a.offering_id = ANY (v_offerings)
       OR (a.changed_at < now() - interval '6 months'
           AND NOT EXISTS (SELECT 1 FROM class_sessions s WHERE s.id = a.session_id)
           AND NOT EXISTS (SELECT 1 FROM course_offerings o WHERE o.id = a.offering_id)));

  IF p_delete THEN
    DELETE FROM rate_limits WHERE bucket = ANY (v_rates) AND reset_at < now() - interval '7 days';
    DELETE FROM feedback WHERE id = ANY (v_feedback);
    DELETE FROM material_reports WHERE id = ANY (v_reports);
    DELETE FROM lecturer_invites WHERE id = ANY (v_invites);
    DELETE FROM tutorial_classes WHERE id = ANY (v_classes);

    -- log_attendance_change() copies the old row, coordinates included, into
    -- attendance_audit on every update. Remove the copies this update makes.
    UPDATE attendance_records SET checkin_lat = NULL, checkin_lng = NULL WHERE id = ANY (v_located);
    DELETE FROM attendance_audit
     WHERE record_id = ANY (v_located) AND action = 'update'
       AND changed_by IS NULL AND changed_at = now();
    UPDATE attendance_audit
       SET old_row = old_row - 'checkin_lat' - 'checkin_lng',
           new_row = new_row - 'checkin_lat' - 'checkin_lng'
     WHERE id = ANY (v_loc_audit);

    -- Cascades through class sessions, attendance, rosters and device hashes.
    -- Those deletes write new audit rows holding names and reg numbers, so the
    -- audit is cleared afterwards, by course and class as well as by id.
    DELETE FROM course_offerings WHERE id = ANY (v_offerings);
    DELETE FROM attendance_audit
     WHERE id = ANY (v_audit) OR session_id = ANY (v_sessions) OR offering_id = ANY (v_offerings);
  END IF;

  RETURN QUERY VALUES
    ('Usage counters',            '7 days after they expire',                    cardinality(v_rates)::BIGINT),
    ('Feedback messages',         '1 year after sending',                        cardinality(v_feedback)::BIGINT),
    ('Reports about files',       '6 months after being resolved',               cardinality(v_reports)::BIGINT),
    ('Unused lecturer invites',   '6 months after expiry',                       cardinality(v_invites)::BIGINT),
    ('Tutorial classes',          '6 months after closing, or 1 year unused',    cardinality(v_classes)::BIGINT),
    ('Check-in locations',        'coordinates cleared after 30 days',           cardinality(v_located)::BIGINT),
    ('Locations in the log',      'coordinates cleared after 30 days',           cardinality(v_loc_audit)::BIGINT),
    ('Course registers',          '6 months after the academic session ends',    cardinality(v_offerings)::BIGINT),
    ('Attendance records',        'deleted with their course register',          v_records),
    ('Attendance change log',     'deleted with its course register',            cardinality(v_audit)::BIGINT);

  IF p_delete THEN
    INSERT INTO retention_runs (counts) VALUES (jsonb_build_object(
      'usage_counters', cardinality(v_rates), 'feedback', cardinality(v_feedback),
      'material_reports', cardinality(v_reports), 'lecturer_invites', cardinality(v_invites),
      'tutorial_classes', cardinality(v_classes), 'checkin_locations', cardinality(v_located),
      'audit_locations', cardinality(v_loc_audit), 'course_offerings', cardinality(v_offerings),
      'attendance_records', v_records, 'attendance_audit', cardinality(v_audit)));
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_arete_retention(BOOLEAN) FROM PUBLIC, anon, authenticated;

-- TO SWITCH ON, only after the owner approves the periods and has read a
-- preview (docs/privacy-records.md):
--   CREATE EXTENSION IF NOT EXISTS pg_cron;
--   SELECT cron.schedule('arete-retention', '30 2 * * *',
--                        'SELECT public.apply_arete_retention(true)');
-- TO SWITCH OFF:
--   SELECT cron.unschedule('arete-retention');

NOTIFY pgrst, 'reload schema';
