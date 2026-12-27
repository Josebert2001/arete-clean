-- Disposable migrated database only. Uses the Supabase auth schema and roles,
-- with Supabase's default privileges (ALL on new public relations to
-- authenticated), or the view checks prove nothing.
-- Needs every migration up to 20261222000000_security_hardening.sql.
\set ON_ERROR_STOP on
BEGIN;
-- 31 = a student with an upload, 32 = another student, 33 = lecturer
INSERT INTO auth.users(id) VALUES
  ('00000000-0000-4000-8000-000000000031'), ('00000000-0000-4000-8000-000000000032'),
  ('00000000-0000-4000-8000-000000000033');
INSERT INTO public.profiles(id, full_name, level, reg_number) VALUES
  ('00000000-0000-4000-8000-000000000031', 'Ada', '100L', 'CYB/26/001'),
  ('00000000-0000-4000-8000-000000000032', 'Bayo', '100L', 'CYB/26/001'),
  ('00000000-0000-4000-8000-000000000033', 'Lecturer', '400L', NULL);
INSERT INTO public.user_roles(user_id, role) VALUES ('00000000-0000-4000-8000-000000000033', 'lecturer');
INSERT INTO public.course_materials(course_code, course_slug, display_name, file_path, uploaded_by, extracted_text)
  VALUES ('CYB 111', 'cyb-111', 'Notes', 'cyb-111/1-a.pdf', '00000000-0000-4000-8000-000000000031', 'real');
INSERT INTO public.course_offerings(id, department, level, course_code, course_title, academic_session)
  SELECT '00000000-0000-4000-8000-0000000000c1', 'cybersecurity', '100L', c.course_code, c.course_title, public.current_academic_session()
  FROM public.catalogue_courses c WHERE c.department = 'cybersecurity' AND c.level = '100L' LIMIT 1;
INSERT INTO public.class_sessions(id, offering_id, checkin_code, status, opened_at, closes_at, code_rotated_at, created_by)
  VALUES ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', 'ABCD', 'open',
    now(), now() + interval '5 minutes', now(), '00000000-0000-4000-8000-000000000033');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000032';

-- The views can be read, never written.
DO $$
DECLARE v_sql TEXT;
BEGIN
  ASSERT (SELECT count(*) FROM public.course_materials_visible) = 1, 'Student cannot read materials';
  PERFORM 1 FROM public.class_notes_published;
  FOREACH v_sql IN ARRAY ARRAY[
    'UPDATE public.course_materials_visible SET extracted_text = ''x''',
    'DELETE FROM public.course_materials_visible',
    'INSERT INTO public.course_materials_visible(course_code, course_slug, display_name, file_path) VALUES (''a'',''a'',''a'',''a'')',
    'UPDATE public.class_notes_published SET body = ''x''',
    'DELETE FROM public.class_notes_published',
    'SELECT public.is_student_of_cohort(auth.uid(), ''cybersecurity'', ''100L'')'
  ] LOOP
    BEGIN
      EXECUTE v_sql;
      RAISE EXCEPTION 'Allowed: %', v_sql;
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;
END $$;

-- A short window cannot replace a longer one, and counters are bounded.
DO $$
DECLARE v_ok INTEGER := 0; r RECORD;
BEGIN
  FOR i IN 1..12 LOOP
    PERFORM public.consume_rate_limit('tutor', 1, 1);
    SELECT * INTO r FROM public.consume_rate_limit('tutor', 8, 600);
    IF r.allowed THEN v_ok := v_ok + 1; END IF;
  END LOOP;
  ASSERT v_ok = 4, 'Limit did not count every call: ' || v_ok;
  ASSERT r.reset_at = now() + interval '600 seconds', 'Short window won';
  FOR i IN 1..70 LOOP PERFORM public.consume_rate_limit('made-up-' || i, 5, 600); END LOOP;
  SELECT * INTO r FROM public.consume_rate_limit('made-up-99', 5, 600);
  ASSERT NOT r.allowed, 'Unlimited counters';
  SELECT * INTO r FROM public.consume_rate_limit('tutor', 1000, 600);
  ASSERT r.allowed, 'An existing counter stopped working at the cap';
  BEGIN
    PERFORM public.consume_rate_limit(repeat('a', 41), 5, 600);
    RAISE EXCEPTION 'Long namespace accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'Long namespace accepted' THEN RAISE; END IF;
  END;
END $$;

-- Check-in works, and guessing stops: even the right code is refused after 15 tries.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000031';
DO $$
DECLARE r RECORD;
BEGIN
  FOR i IN 1..15 LOOP
    SELECT * INTO r FROM public.check_in('00000000-0000-4000-8000-0000000000d1', 'ZZZZ', 'device-ada-1');
    ASSERT NOT r.ok AND r.message LIKE 'That code is wrong%', r.message;
  END LOOP;
  SELECT * INTO r FROM public.check_in('00000000-0000-4000-8000-0000000000d1', 'ABCD', 'device-ada-1');
  ASSERT NOT r.ok AND r.message LIKE 'Too many tries%', r.message;
END $$;
RESET ROLE;
DELETE FROM public.rate_limits;
SET LOCAL ROLE authenticated;
DO $$
DECLARE r RECORD;
BEGIN
  SELECT * INTO r FROM public.check_in('00000000-0000-4000-8000-0000000000d1', 'abcd', 'device-ada-1');
  ASSERT r.ok, r.message;
  ASSERT (SELECT count(*) FROM public.attendance_records WHERE student_id = auth.uid() AND device_hash <> 'device-ada-1') = 1,
    'Device ID not hashed';
END $$;

-- Direct writes are bounded; ordinary ones and upserts still work.
DO $$
BEGIN
  FOR i IN 1..60 LOOP
    INSERT INTO public.user_progress(user_id, storage_key, progress) VALUES (auth.uid(), 'k' || i, '{}');
  END LOOP;
  INSERT INTO public.user_progress(user_id, storage_key, progress) VALUES (auth.uid(), 'k1', '{"a":1}')
    ON CONFLICT (user_id, storage_key) DO UPDATE SET progress = EXCLUDED.progress;
  BEGIN
    INSERT INTO public.user_progress(user_id, storage_key, progress) VALUES (auth.uid(), 'k61', '{}');
    RAISE EXCEPTION 'Unlimited progress records';
  EXCEPTION WHEN program_limit_exceeded THEN NULL; END;
  BEGIN
    UPDATE public.user_progress SET progress = jsonb_build_object('a', repeat('x', 600000)) WHERE storage_key = 'k1';
    RAISE EXCEPTION 'Oversized progress accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE public.profiles SET full_name = repeat('x', 200) WHERE id = auth.uid();
    RAISE EXCEPTION 'Oversized name accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  FOR i IN 1..20 LOOP INSERT INTO public.feedback(user_id, rating, message) VALUES (auth.uid(), 5, 'ok'); END LOOP;
  BEGIN
    INSERT INTO public.feedback(user_id, rating, created_at) VALUES (auth.uid(), 5, now() - interval '9 days');
    RAISE EXCEPTION 'Unlimited feedback';
  EXCEPTION WHEN program_limit_exceeded THEN NULL; END;
END $$;

-- Two accounts share a reg number: a reset must not pick one.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000033';
DO $$
DECLARE r RECORD;
BEGIN
  SELECT * INTO r FROM public.reset_student_device('CYB/26/001');
  ASSERT NOT r.ok AND r.message LIKE 'More than one account%', r.message;
END $$;
ROLLBACK;
