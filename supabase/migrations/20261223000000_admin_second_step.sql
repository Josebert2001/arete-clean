-- Admin rights need a second sign-in step (a code from an authenticator app).
-- Run manually in the Supabase SQL editor. Idempotent: safe to re-run.
--
-- ORDER MATTERS, so that nobody is locked out:
--   1. Deploy the app version that has the second step on /admin.
--   2. Open /admin, scan the code with an authenticator app, and add a backup
--      device while you are there.
--   3. Run this file. It stops, changing nothing, while no admin has done step 2.
--
-- What it does: is_admin() is the one check behind every admin function and
-- admin row policy, so it now also asks that this session passed the second
-- step (the token's `aal` claim, which only Supabase Auth can set).
-- reset_student_device() and the uploaded-files policy looked the role up
-- themselves, so they now ask is_admin() too.
-- Lecturers, course reps, aides and students are not affected, and an admin who
-- has not done the second step keeps what a lecturer can do.
--
-- LOST YOUR PHONE AND YOUR BACKUP? The SQL editor does not use is_admin(), so
-- it always works. Remove the old devices, then set up again on /admin:
--   DELETE FROM auth.mfa_factors
--   WHERE user_id = (SELECT id FROM auth.users WHERE email = '<your email>');
-- Do that only when you are about to set up again straight away: until you do,
-- anyone who can open your email inbox could set it up instead of you.
--
-- TO TURN THE SECOND STEP OFF: run the is_admin() definition in
-- 20260924000000_attendance_admin.sql again.
--
-- Needs 20260923050000, 20260924000000 and 20261110000000. If you ever re-run a file that
-- defines any of these (20261110000000 for the files policy), run this one again after it.

BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
     AND NOT EXISTS (
       SELECT 1 FROM public.user_roles r
       JOIN auth.mfa_factors f ON f.user_id = r.user_id
       WHERE r.role = 'admin' AND f.status = 'verified'
     ) THEN
    RAISE EXCEPTION 'No admin has set up the second sign-in step yet. Open /admin and set it up first. Nothing was changed.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     AND EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin');
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.reset_student_device(p_reg_number TEXT)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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

  IF NOT is_admin() AND NOT EXISTS (
    SELECT 1 FROM offering_lecturers ol
    JOIN course_offerings co ON co.id = ol.offering_id
    WHERE ol.lecturer_id = auth.uid() AND is_eligible_for_offering(co.id, v_sid)
  ) THEN
    RETURN QUERY SELECT FALSE, CASE WHEN v_role = 'admin'
      THEN 'Open the Admin page and enter your sign-in code first, then try again.'
      ELSE 'That student is not on a roster for a course you teach.' END;
    RETURN;
  END IF;

  DELETE FROM student_devices WHERE student_id = v_sid;
  RETURN QUERY SELECT TRUE, 'Device reset. The student can now check in on a new device.';
END;
$$;

REVOKE ALL ON FUNCTION public.reset_student_device(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_student_device(TEXT) TO authenticated;

-- Opening uploaded files as an admin looked the role up another way.
DROP POLICY IF EXISTS "Admins read course materials" ON storage.objects;
CREATE POLICY "Admins read course materials"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'course-materials' AND public.is_admin());

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Read-only: who is an admin, and has each one set up the second step? An
-- admin who shows "NOT YET" should do it now, or have the role removed.
SELECT u.email AS "Admin",
  CASE WHEN count(f.id) = 0 THEN 'NOT YET'
       WHEN count(f.id) = 1 THEN 'Yes, one device (add a backup)'
       ELSE 'Yes, ' || count(f.id) || ' devices' END AS "Second step set up"
FROM public.user_roles r
JOIN auth.users u ON u.id = r.user_id
LEFT JOIN auth.mfa_factors f ON f.user_id = r.user_id AND f.status = 'verified'
WHERE r.role = 'admin'
GROUP BY u.email
ORDER BY u.email;
