-- Disposable migrated database only. Never run on the live project.
-- Needs every migration through 20261222100000_retention_cleanup.sql.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id) VALUES
  ('00000000-0000-4000-8000-000000000031'), ('00000000-0000-4000-8000-000000000032');
INSERT INTO public.user_roles(user_id, role) VALUES ('00000000-0000-4000-8000-000000000031', 'lecturer');

-- c1 = finished course, c2 = current course, c3 = old session typed on a course taught now
INSERT INTO public.course_offerings(id, course_code, course_title, department, level, academic_session, created_at) VALUES
  ('00000000-0000-4000-8000-0000000000c1', 'CYB 111', 'Old', 'cybersecurity', '100L', '2020/2021', now() - interval '3 years'),
  ('00000000-0000-4000-8000-0000000000c2', 'CYB 112', 'Now', 'cybersecurity', '100L',
     extract(year FROM now())::int || '/' || extract(year FROM now())::int + 1, now() - interval '3 months'),
  ('00000000-0000-4000-8000-0000000000c3', 'CYB 113', 'Typo', 'cybersecurity', '100L', '2020/2021', now() - interval '3 years');
INSERT INTO public.class_sessions(id, offering_id, held_on, closes_at, status, checkin_code, created_by)
SELECT s::uuid, o::uuid, d, now() - interval '40 days', 'closed', 'ABC123', '00000000-0000-4000-8000-000000000031'
FROM (VALUES
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', current_date - 1000),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c2', current_date - 40),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c3', current_date - 5)) v(s, o, d);
INSERT INTO public.attendance_records(id, session_id, student_id, capture, marked_by, full_name_snapshot,
                                      reg_number_snapshot, checkin_lat, checkin_lng, marked_at)
SELECT r::uuid, s::uuid, '00000000-0000-4000-8000-000000000032', 'self', '00000000-0000-4000-8000-000000000032',
       'Ada Okon', 'CYB/20/001', 5.04, 7.92, t
FROM (VALUES
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1', now() - interval '1000 days'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000d2', now() - interval '40 days'),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000d3', now() - interval '5 days')) v(r, s, t);
-- A lecturer's old correction on the current course, logged with coordinates.
INSERT INTO public.attendance_audit(action, record_id, session_id, offering_id, student_id, old_row, new_row, changed_at)
VALUES ('update', '00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000d2',
        '00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000032',
        '{"checkin_lat": 5.04, "checkin_lng": 7.92, "status": "absent"}', '{"checkin_lat": 5.04, "checkin_lng": 7.92, "status": "present"}',
        now() - interval '39 days');
-- Two steps: an insert trigger stamps feedback with the current time.
INSERT INTO public.feedback(user_id, rating, message) VALUES
  ('00000000-0000-4000-8000-000000000032', 5, 'old'), ('00000000-0000-4000-8000-000000000032', 5, 'new');
UPDATE public.feedback SET created_at = now() - CASE message WHEN 'old' THEN interval '13 months' ELSE interval '11 months' END;
INSERT INTO public.lecturer_invites(offering_id, email, invited_by, status, expires_at)
SELECT '00000000-0000-4000-8000-0000000000c2', e, '00000000-0000-4000-8000-000000000031', s, now() - interval '7 months'
FROM (VALUES ('unused@example.com', 'revoked'), ('joined@example.com', 'accepted')) v(e, s);
INSERT INTO public.tutorial_classes(id, title, join_code, tutor_id, created_at, closed_at) VALUES
  ('00000000-0000-4000-8000-0000000000f1', 'Closed long ago', 'AAAAAA', '00000000-0000-4000-8000-000000000031', now() - interval '9 months', now() - interval '7 months'),
  ('00000000-0000-4000-8000-0000000000f2', 'Forgotten', 'BBBBBB', '00000000-0000-4000-8000-000000000031', now() - interval '14 months', NULL),
  ('00000000-0000-4000-8000-0000000000f3', 'Old but busy', 'CCCCCC', '00000000-0000-4000-8000-000000000031', now() - interval '14 months', NULL);
INSERT INTO public.class_members(class_id, student_id, joined_at) VALUES
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-000000000032', now() - interval '2 months');

-- Neither visitors nor signed-in users can run it or read the run log.
DO $$ BEGIN
  ASSERT NOT has_function_privilege('authenticated', 'public.apply_arete_retention(boolean)', 'EXECUTE'), 'Signed-in user can run retention';
  ASSERT NOT has_function_privilege('anon', 'public.apply_arete_retention(boolean)', 'EXECUTE'), 'Visitor can run retention';
  ASSERT NOT has_table_privilege('authenticated', 'public.retention_runs', 'SELECT'), 'Signed-in user can read the run log';
END $$;

-- The preview counts and changes nothing.
DO $$ BEGIN
  ASSERT (SELECT row_count FROM public.apply_arete_retention() WHERE item = 'Course registers') = 1, 'Preview miscounted courses';
  ASSERT (SELECT row_count FROM public.apply_arete_retention() WHERE item = 'Check-in locations') = 2, 'Preview miscounted locations';
  ASSERT (SELECT count(*) FROM public.course_offerings WHERE id::text LIKE '%0000000000c_') = 3, 'Preview deleted a course';
  ASSERT (SELECT count(*) FROM public.attendance_records WHERE checkin_lat IS NOT NULL) = 3, 'Preview cleared a location';
  ASSERT (SELECT count(*) FROM public.retention_runs) = 0, 'Preview logged a run';
END $$;

SELECT * FROM public.apply_arete_retention(true);

DO $$ BEGIN
  ASSERT (SELECT array_agg(right(id::text, 2) ORDER BY id) FROM public.course_offerings WHERE id::text LIKE '%0000000000c_') = ARRAY['c2', 'c3'], 'Wrong courses kept';
  ASSERT NOT EXISTS (SELECT 1 FROM public.attendance_records WHERE id = '00000000-0000-4000-8000-0000000000e1'), 'Old attendance kept';
  ASSERT NOT EXISTS (SELECT 1 FROM public.attendance_audit WHERE session_id = '00000000-0000-4000-8000-0000000000d1'), 'Name left in the change log';
  ASSERT (SELECT checkin_lat IS NULL AND full_name_snapshot = 'Ada Okon' FROM public.attendance_records WHERE id = '00000000-0000-4000-8000-0000000000e2'), 'Location not cleared, or the record itself was lost';
  ASSERT (SELECT checkin_lat IS NOT NULL FROM public.attendance_records WHERE id = '00000000-0000-4000-8000-0000000000e3'), 'Recent location cleared';
  ASSERT (SELECT count(*) = 1 AND bool_and(NOT old_row ? 'checkin_lat' AND NOT new_row ? 'checkin_lng' AND new_row ->> 'status' = 'present')
            FROM public.attendance_audit WHERE record_id = '00000000-0000-4000-8000-0000000000e2'), 'Change log: location left, or history lost';
  ASSERT (SELECT array_agg(message) FROM public.feedback) = ARRAY['new'], 'Wrong feedback kept';
  ASSERT (SELECT array_agg(email) FROM public.lecturer_invites) = ARRAY['joined@example.com'], 'Wrong invites kept';
  ASSERT (SELECT array_agg(join_code::text) FROM public.tutorial_classes) = ARRAY['CCCCCC'], 'Wrong tutorial classes kept';
  ASSERT (SELECT count(*) FROM public.retention_runs) = 1, 'Run not logged';
  ASSERT (SELECT sum(row_count) FROM public.apply_arete_retention()) = 0, 'A second run would delete more';
END $$;
ROLLBACK;
\echo 'retention_cleanup: all checks passed'
