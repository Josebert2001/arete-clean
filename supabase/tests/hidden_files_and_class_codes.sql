-- Disposable migrated database only, like security_hardening.sql.
-- Needs every migration up to 20261222010000_hidden_files_and_class_codes.sql.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL request.jwt.claims = '{"aal":"aal2"}';
-- 41 = uploader, 42 = another student, 43 = lecturer, 44 = admin
INSERT INTO auth.users(id) SELECT ('00000000-0000-4000-8000-0000000000' || n)::uuid FROM generate_series(41, 44) n;
INSERT INTO public.profiles(id, full_name, level, department)
  SELECT ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'P' || n, '100L', 'cybersecurity' FROM generate_series(41, 44) n;
INSERT INTO public.user_roles(user_id, role) VALUES
  ('00000000-0000-4000-8000-000000000043', 'lecturer'), ('00000000-0000-4000-8000-000000000044', 'admin');
INSERT INTO public.course_materials(course_code, course_slug, display_name, file_path, uploaded_by, extracted_text, moderation_status)
  VALUES ('CYB 111', 'cyb-111', 'hidden', 'cyb-111/1-a.pdf', '00000000-0000-4000-8000-000000000041', 'private', 'hidden'),
         ('CYB 111', 'cyb-111', 'shown', 'cyb-111/2-a.pdf', '00000000-0000-4000-8000-000000000041', 'ok', 'visible');
INSERT INTO public.course_offerings(id, department, level, course_code, course_title, academic_session)
  SELECT '00000000-0000-4000-8000-0000000000c2', 'cybersecurity', '100L', c.course_code, c.course_title, public.current_academic_session()
  FROM public.catalogue_courses c WHERE c.department = 'cybersecurity' AND c.level = '100L' LIMIT 1;
INSERT INTO public.offering_lecturers(offering_id, lecturer_id)
  VALUES ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000043');
INSERT INTO public.class_sessions(id, offering_id, checkin_code, status, opened_at, closes_at, code_rotated_at, created_by)
  VALUES ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c2', 'ABCD', 'open',
    now(), now() + interval '5 minutes', now(), '00000000-0000-4000-8000-000000000043');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000042';
DO $$
DECLARE r RECORD;
BEGIN
  ASSERT (SELECT array_agg(display_name) FROM public.course_materials) = ARRAY['shown'], 'Hidden file readable';
  SELECT * INTO r FROM public.check_in('00000000-0000-4000-8000-0000000000d2', 'ABCD', 'device-of-42');
  ASSERT r.ok, r.message;
  ASSERT (SELECT count(*) FROM public.attendance_records) = 1, 'Own record not readable';
  ASSERT (SELECT count(*) FROM public.class_sessions) = 0, 'Live code readable after check-in';
END $$;

-- The lecturer still sees the live class, then closes it.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000043';
DO $$ BEGIN
  ASSERT (SELECT checkin_code FROM public.class_sessions) = 'ABCD', 'Lecturer lost the live class';
  UPDATE public.class_sessions SET status = 'closed';
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000042';
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.class_sessions) = 1, 'History missing after the class closed';
END $$;
-- Another student never sees the class; the uploader and an admin see the hidden file.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000041';
DO $$ DECLARE n INTEGER; BEGIN
  ASSERT (SELECT count(*) FROM public.class_sessions) = 0, 'Class visible to a student who was absent';
  ASSERT (SELECT count(*) FROM public.course_materials) = 2, 'Uploader cannot see an own hidden file';
  DELETE FROM public.course_materials WHERE display_name = 'hidden';
  GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n = 1, 'Uploader cannot delete an own hidden file';
END $$;
RESET ROLE;
UPDATE public.course_materials SET moderation_status = 'hidden';
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000044';
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.course_materials) = 1, 'Admin cannot see a hidden file';
END $$;
ROLLBACK;
