-- Disposable migrated database only. Uses the Supabase auth schema and roles.
-- Needs every migration up to 20261223000000_admin_second_step.sql.
\set ON_ERROR_STOP on
BEGIN;
-- 41 = admin, 42 = lecturer with no courses, 43 = student with a bound device
INSERT INTO auth.users(id, email) VALUES
  ('00000000-0000-4000-8000-000000000041', 'a41@example.test'), ('00000000-0000-4000-8000-000000000042', 'l42@example.test'),
  ('00000000-0000-4000-8000-000000000043', 's43@example.test');
INSERT INTO public.profiles(id, full_name, level, reg_number) VALUES
  ('00000000-0000-4000-8000-000000000043', 'Ada', '100L', 'CYB/26/043');
INSERT INTO public.user_roles(user_id, role) VALUES
  ('00000000-0000-4000-8000-000000000041', 'admin'), ('00000000-0000-4000-8000-000000000042', 'lecturer');
INSERT INTO public.student_devices(student_id, device_hash) VALUES ('00000000-0000-4000-8000-000000000043', 'hash-of-device');
INSERT INTO storage.objects(bucket_id, name) VALUES ('course-materials', 'second-step-test.pdf');

-- No row policy may look the caller's admin role up around is_admin().
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT 1 FROM pg_policies
    WHERE coalesce(qual, '') || coalesce(with_check, '') LIKE '%is_admin_user(auth.uid())%'), 'A policy skips the second step';
END $$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000041';

-- An admin who only opened an email link has no admin rights.
DO $$
DECLARE v_claims TEXT; v_made BOOLEAN;
BEGIN
  FOREACH v_claims IN ARRAY ARRAY[
    '{"sub":"00000000-0000-4000-8000-000000000041","role":"authenticated","aal":"aal1"}',
    '{"sub":"00000000-0000-4000-8000-000000000041","role":"authenticated"}'] LOOP
    PERFORM set_config('request.jwt.claims', v_claims, true);
    ASSERT public.is_admin() IS FALSE, 'Admin rights without the second step';
    ASSERT (SELECT count(*) FROM public.admin_list_staff()) = 0, 'Staff listed without the second step';
    ASSERT (SELECT count(*) FROM public.admin_find_users('s43@example.test')) = 0, 'User lookup without the second step';
    ASSERT NOT (SELECT ok FROM public.admin_set_role('00000000-0000-4000-8000-000000000043', 'admin')), 'Role granted without the second step';
    ASSERT NOT (SELECT ok FROM public.reset_student_device('CYB/26/043')), 'Device reset without the second step';
    ASSERT (SELECT count(*) FROM storage.objects WHERE name = 'second-step-test.pdf') = 0, 'File opened without the second step';
    v_made := FALSE;
    BEGIN
      INSERT INTO public.course_offerings(department, level, course_code, course_title, academic_session)
        SELECT department, level, course_code, course_title, public.current_academic_session()
        FROM public.catalogue_courses LIMIT 1;
      v_made := TRUE;
    EXCEPTION WHEN OTHERS THEN NULL; END;  -- a trigger or the row policy refuses it
    ASSERT NOT v_made, 'Offering created without the second step';
  END LOOP;
END $$;

-- The same account after entering a code.
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000041","role":"authenticated","aal":"aal2"}', true);
DO $$ BEGIN
  ASSERT public.is_admin(), 'Admin refused after the second step';
  ASSERT (SELECT count(*) FROM public.admin_list_staff()) >= 2, 'Staff not listed after the second step';
  ASSERT (SELECT ok FROM public.reset_student_device('CYB/26/043')), 'Device reset refused after the second step';
  ASSERT (SELECT count(*) FROM storage.objects WHERE name = 'second-step-test.pdf') = 1, 'File refused after the second step';
  INSERT INTO public.course_offerings(department, level, course_code, course_title, academic_session)
    SELECT department, level, course_code, course_title, public.current_academic_session()
    FROM public.catalogue_courses LIMIT 1;
END $$;

-- The second step gives nobody else admin rights, and lecturers do not need it.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000042';
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000042","role":"authenticated","aal":"aal2"}', true);
DO $$ BEGIN
  ASSERT NOT public.is_admin(), 'Lecturer became an admin';
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000042","role":"authenticated","aal":"aal1"}', true);
DO $$ BEGIN
  ASSERT public.can_run_classes(), 'Lecturer lost class rights';
  ASSERT (SELECT message FROM public.reset_student_device('CYB/26/043')) LIKE 'That student is not on a roster%', 'Lecturer rule changed';
END $$;
ROLLBACK;
