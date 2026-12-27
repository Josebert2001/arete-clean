-- Security hardening from the 22 December 2026 audit.
-- Run manually in the Supabase SQL editor. Needs the files up to
-- 20261203050000_academic_aides.sql; the two tutorial-class files can come
-- before or after it. All or nothing: if an
-- earlier file is missing it stops with that file's name and changes nothing.
-- Works with the frontend from before or after this change, in either order.
--
--   1. The two student-facing views become read-only for students. They run
--      with their owner's rights, so they must never be writable: Supabase's
--      default privileges grant more than SELECT on every new relation, and
--      revoking from anon/PUBLIC alone leaves `authenticated` with the rest.
--   2. consume_rate_limit(): the longest window asked for wins, namespaces are
--      a fixed shape, and one account can hold a bounded number of counters.
--   3. check_in(): a per-student limit on tries.
--   4. reset_student_device(): refuses a reg number shared by two accounts.
--   5. Size limits on the text and JSON students write directly.
--   6. Privileges and helper functions the app does not use are taken away.

-- Not for re-running: 20261223000000_admin_second_step.sql replaced part of
-- this file, and running it again would bring the older, weaker version back.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace
             AND proname = 'is_admin' AND prosrc LIKE '%aal2%') THEN
    RAISE EXCEPTION 'This file was replaced by 20261223000000_admin_second_step.sql. Nothing was changed.';
  END IF;
END $$;

-- check_in() below hashes device IDs. On a database whose stored IDs were never
-- hashed that would turn every student away, so stop before touching anything.
DO $$ BEGIN
  IF to_regclass('public.rate_limits') IS NULL THEN
    RAISE EXCEPTION 'Run 20260827000000_rate_limits.sql first';
  ELSIF to_regclass('public.privacy_migrations') IS NULL THEN
    RAISE EXCEPTION 'Run 20261102050000_attendance_privacy.sql first';
  ELSIF to_regclass('public.class_notes_published') IS NULL THEN
    RAISE EXCEPTION 'Run 20261203010000_class_notes.sql first';
  END IF;
END $$;

-- 1. Read-only views ---------------------------------------------------------
REVOKE ALL ON public.course_materials_visible FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.course_materials_visible TO authenticated;
REVOKE ALL ON public.class_notes_published FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.class_notes_published TO authenticated;

-- 2. Rate limiter --------------------------------------------------------------
ALTER TABLE public.rate_limits ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE public.rate_limits ADD COLUMN IF NOT EXISTS user_id UUID;
CREATE INDEX IF NOT EXISTS rate_limits_user_id_idx ON public.rate_limits (user_id);

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_namespace      TEXT,
  p_limit          INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE (allowed BOOLEAN, remaining INTEGER, reset_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid    UUID := auth.uid();
  v_now    TIMESTAMPTZ := NOW();
  v_window INTERVAL;
  v_bucket TEXT;
  v_count  INTEGER;
  v_reset  TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'consume_rate_limit requires an authenticated caller';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_window_seconds IS NULL OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'consume_rate_limit needs a positive limit and window';
  END IF;
  IF p_namespace IS NULL OR p_namespace !~ '^[a-z0-9:_-]{1,40}$' THEN
    RAISE EXCEPTION 'consume_rate_limit needs a short lower-case namespace';
  END IF;

  v_window := make_interval(secs => p_window_seconds);
  v_bucket := p_namespace || ':' || v_uid::TEXT;

  -- The app uses about 25 namespaces. An account holding 60 counters has made
  -- some up: drop its expired ones, and refuse a new one if that is not enough.
  -- Refused by RETURN, not RAISE, because the API allows a request on an error.
  IF NOT EXISTS (SELECT 1 FROM rate_limits rl WHERE rl.bucket = v_bucket)
     AND (SELECT count(*) FROM rate_limits rl WHERE rl.user_id = v_uid) >= 60 THEN
    DELETE FROM rate_limits rl WHERE rl.user_id = v_uid AND rl.reset_at <= v_now;
    IF (SELECT count(*) FROM rate_limits rl WHERE rl.user_id = v_uid) >= 60 THEN
      RETURN QUERY SELECT FALSE, 0, v_now + v_window;
      RETURN;
    END IF;
  END IF;

  -- One statement, so concurrent requests from the same user serialise on the
  -- row lock. While a window is running, a longer window restates it from its
  -- own start and a shorter one changes nothing. Rows from before started_at
  -- existed keep their reset time until they expire.
  INSERT INTO rate_limits AS rl (bucket, count, reset_at, started_at, user_id)
  VALUES (v_bucket, 1, v_now + v_window, v_now, v_uid)
  ON CONFLICT (bucket) DO UPDATE
    SET count = CASE WHEN rl.reset_at <= v_now THEN 1 ELSE rl.count + 1 END,
        started_at = CASE WHEN rl.reset_at <= v_now THEN v_now ELSE rl.started_at END,
        reset_at = CASE
                     WHEN rl.reset_at <= v_now THEN v_now + v_window
                     ELSE GREATEST(rl.reset_at, rl.started_at + v_window)
                   END,
        user_id = v_uid
  RETURNING rl.count, rl.reset_at INTO v_count, v_reset;

  RETURN QUERY SELECT (v_count <= p_limit), GREATEST(0, p_limit - v_count), v_reset;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO authenticated;

-- 3. Check-in --------------------------------------------------------------------
-- The body is 20261102050000_attendance_privacy.sql's plus the limit. This is
-- now the definition to copy from: keep the device hashing and the coordinate
-- minimisation in any later version.
CREATE OR REPLACE FUNCTION public.check_in(p_session_id uuid, p_code text, p_device_hash text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision)
 RETURNS TABLE(ok boolean, message text, flagged boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_uid       UUID := auth.uid();
  v_session   class_sessions%ROWTYPE;
  v_name      TEXT;
  v_reg       TEXT;
  v_flag_loc  BOOLEAN := FALSE;
  v_dist      DOUBLE PRECISION;
  v_bound     TEXT;
  v_device_hash TEXT;
  v_allowed   BOOLEAN;
  v_code      TEXT := upper(trim(p_code));
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT FALSE, 'You must be signed in to check in.', FALSE; RETURN;
  END IF;
  IF p_device_hash IS NULL OR length(p_device_hash) < 8 THEN
    RETURN QUERY SELECT FALSE, 'This device could not be identified.', FALSE; RETURN;
  END IF;
  v_device_hash := encode(digest(p_device_hash, 'sha256'), 'hex');

  -- Charged before the code is compared, so a right answer is refused too once
  -- the allowance is spent. Returned, never raised: raising would roll the
  -- charge back.
  SELECT rl.allowed INTO v_allowed FROM public.consume_rate_limit('check-in', 15, 600) rl;
  IF NOT coalesce(v_allowed, TRUE) THEN
    RETURN QUERY SELECT FALSE, 'Too many tries. Wait a few minutes, or ask your lecturer to mark you.', FALSE; RETURN;
  END IF;

  SELECT * INTO v_session FROM class_sessions WHERE id = p_session_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'That class session was not found.', FALSE; RETURN;
  END IF;
  IF v_session.status <> 'open' OR NOW() > v_session.closes_at THEN
    RETURN QUERY SELECT FALSE, 'Check-in for this class is closed.', FALSE; RETURN;
  END IF;

  -- The current code, while the lecturer's screen is still rotating it (45s
  -- covers one missed rotation), or the one it just replaced, for 20s.
  IF NOT (
    (v_code = upper(trim(v_session.checkin_code))
       AND NOW() - v_session.code_rotated_at <= INTERVAL '45 seconds')
    OR
    (v_session.previous_code IS NOT NULL
       AND v_code = upper(trim(v_session.previous_code))
       AND NOW() - v_session.code_rotated_at <= INTERVAL '20 seconds')
  ) THEN
    RETURN QUERY SELECT FALSE, 'That code is wrong or has expired. Read the current one and try again.', FALSE; RETURN;
  END IF;

  IF NOT is_eligible_for_offering(v_session.offering_id, v_uid) THEN
    RETURN QUERY SELECT FALSE,
      'This class is not on your course list. Ask your lecturer to add you if you take it as an elective.',
      FALSE;
    RETURN;
  END IF;

  IF v_session.perimeter_lat IS NOT NULL AND p_lat IS NOT NULL AND p_lng IS NOT NULL THEN
    v_dist := 111320.0 * sqrt(
                power(p_lat - v_session.perimeter_lat, 2) +
                power((p_lng - v_session.perimeter_lng) * cos(radians(v_session.perimeter_lat)), 2)
              );
  END IF;

  IF v_session.enforce_geofence THEN
    IF p_lat IS NULL OR p_lng IS NULL THEN
      RETURN QUERY SELECT FALSE,
        'This class needs your location. Turn location on for your browser and try again.',
        FALSE;
      RETURN;
    END IF;
    IF v_session.perimeter_radius_m IS NULL OR v_session.perimeter_lat IS NULL THEN
      RETURN QUERY SELECT FALSE,
        'This class has not set a location yet. Ask your lecturer to reopen the session.',
        FALSE;
      RETURN;
    END IF;
    IF v_dist IS NULL OR v_dist > v_session.perimeter_radius_m THEN
      RETURN QUERY SELECT FALSE,
        'You appear to be outside the class location, so check-in was blocked.',
        FALSE;
      RETURN;
    END IF;
  END IF;

  SELECT device_hash INTO v_bound FROM student_devices WHERE student_id = v_uid;
  IF v_bound IS NULL THEN
    INSERT INTO student_devices (student_id, device_hash)
    VALUES (v_uid, v_device_hash)
    ON CONFLICT (student_id) DO NOTHING;

    SELECT device_hash INTO v_bound FROM student_devices WHERE student_id = v_uid;
  END IF;

  IF v_bound <> v_device_hash THEN
    RETURN QUERY SELECT FALSE,
      'This is not your registered device. Ask your lecturer to reset your device, then try again.',
      FALSE;
    RETURN;
  END IF;

  BEGIN
    INSERT INTO session_devices (session_id, device_hash, student_id)
    VALUES (p_session_id, v_device_hash, v_uid);
  EXCEPTION WHEN unique_violation THEN
    RETURN QUERY SELECT FALSE, 'This device has already checked in for this class.', FALSE; RETURN;
  END;

  INSERT INTO offering_students (offering_id, student_id)
  VALUES (v_session.offering_id, v_uid)
  ON CONFLICT (offering_id, student_id) DO NOTHING;

  SELECT full_name, reg_number INTO v_name, v_reg FROM profiles WHERE id = v_uid;

  IF v_session.perimeter_radius_m IS NOT NULL AND v_dist IS NOT NULL
     AND v_dist > v_session.perimeter_radius_m THEN
    v_flag_loc := TRUE;
  END IF;

  INSERT INTO attendance_records (
    session_id, student_id, status, capture,
    full_name_snapshot, reg_number_snapshot,
    device_hash, checkin_lat, checkin_lng, location_flagged,
    marked_by, marked_at
  ) VALUES (
    p_session_id, v_uid, 'present', 'self',
    v_name, v_reg,
    v_device_hash,
    CASE WHEN v_session.enforce_geofence THEN p_lat ELSE NULL END,
    CASE WHEN v_session.enforce_geofence THEN p_lng ELSE NULL END,
    v_flag_loc,
    v_uid, NOW()
  )
  ON CONFLICT (session_id, student_id) DO NOTHING;

  RETURN QUERY SELECT TRUE,
    CASE WHEN v_flag_loc THEN 'Checked in — your location looked off, so a lecturer will confirm it.'
         ELSE 'Checked in. You are marked present.' END,
    v_flag_loc;
END;
$function$;

-- 4. Device reset ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reset_student_device(p_reg_number text)
 RETURNS TABLE(ok boolean, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sid  UUID;
  v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM user_roles WHERE user_id = auth.uid();
  IF v_role IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Only a lecturer can reset a device.'; RETURN;
  END IF;

  -- Reg numbers are typed by students and are not unique. Never guess.
  IF (SELECT count(*) FROM profiles WHERE reg_number = trim(p_reg_number)) > 1 THEN
    RETURN QUERY SELECT FALSE, 'More than one account uses that reg number. Ask an admin to sort it out first.'; RETURN;
  END IF;

  SELECT id INTO v_sid FROM profiles WHERE reg_number = trim(p_reg_number);
  IF v_sid IS NULL THEN
    RETURN QUERY SELECT FALSE, 'No student found with that reg number.'; RETURN;
  END IF;

  IF v_role <> 'admin' AND NOT EXISTS (
    SELECT 1 FROM offering_lecturers ol
    JOIN course_offerings co ON co.id = ol.offering_id
    WHERE ol.lecturer_id = auth.uid() AND is_eligible_for_offering(co.id, v_sid)
  ) THEN
    RETURN QUERY SELECT FALSE, 'That student is not on a roster for a course you teach.'; RETURN;
  END IF;

  DELETE FROM student_devices WHERE student_id = v_sid;
  RETURN QUERY SELECT TRUE, 'Device reset. The student can now check in on a new device.';
END;
$function$;

-- 5. Size limits ---------------------------------------------------------------------
-- NOT VALID: existing rows are not checked now, only new writes.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_progress_size') THEN
    ALTER TABLE public.user_progress ADD CONSTRAINT user_progress_size
      CHECK (char_length(storage_key) <= 80 AND octet_length(progress::TEXT) <= 524288) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_size') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_size
      CHECK (char_length(full_name) <= 120
        AND char_length(coalesce(reg_number, '')) <= 40
        AND char_length(coalesce(department, '')) <= 60
        AND char_length(coalesce(department_other, '')) <= 120
        AND coalesce(pg_column_size(selected_courses), 0) <= 8192) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'feedback_size') THEN
    ALTER TABLE public.feedback ADD CONSTRAINT feedback_size
      CHECK (char_length(coalesce(message, '')) <= 5000 AND char_length(coalesce(page, '')) <= 500) NOT VALID;
  END IF;
END $$;

-- The app keeps about 15 progress records per student.
CREATE OR REPLACE FUNCTION public.limit_progress_rows()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  -- An upsert fires this for a record that already exists: always allowed.
  IF NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = NEW.user_id AND storage_key = NEW.storage_key)
     AND (SELECT count(*) FROM user_progress WHERE user_id = NEW.user_id) >= 60 THEN
    RAISE EXCEPTION 'too many progress records' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS limit_progress_rows ON public.user_progress;
CREATE TRIGGER limit_progress_rows BEFORE INSERT ON public.user_progress
  FOR EACH ROW EXECUTE FUNCTION public.limit_progress_rows();

CREATE OR REPLACE FUNCTION public.limit_feedback_rows()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  NEW.created_at := NOW();
  IF (SELECT count(*) FROM feedback WHERE user_id = NEW.user_id
      AND created_at > NOW() - INTERVAL '1 day') >= 20 THEN
    RAISE EXCEPTION 'too much feedback for one day' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS limit_feedback_rows ON public.feedback;
CREATE TRIGGER limit_feedback_rows BEFORE INSERT ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.limit_feedback_rows();

-- 6. Privileges nothing uses ------------------------------------------------------------
-- Row level security already refuses these; this is the second lock.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Helpers that take someone else's id. Only other SECURITY DEFINER functions
-- call them, and those run as the owner. (is_admin_user and
-- offering_has_class_sessions stay: a row policy calls them as the student.)
REVOKE ALL ON FUNCTION public.is_student_of_cohort(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_eligible_for_offering(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.inviter_still_valid(UUID, UUID) FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
