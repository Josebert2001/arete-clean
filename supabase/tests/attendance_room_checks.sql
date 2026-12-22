-- Disposable migrated database only. Uses the Supabase auth schema and roles.
\set ON_ERROR_STOP on
BEGIN;
-- 31 admin, 32 lecturer, 33 lecturer of nothing, 34-37 students
INSERT INTO auth.users(id, email) SELECT ('00000000-0000-4000-8000-0000000000' || n)::uuid, n || '@example.com'
  FROM generate_series(31, 37) n;
INSERT INTO public.profiles(id, full_name, reg_number, level, department) VALUES
  ('00000000-0000-4000-8000-000000000034', 'Ada',   '21/CY/CS/001', '200L', 'cybersecurity'),
  ('00000000-0000-4000-8000-000000000035', 'Bayo',  '21/CY/CS/002', '200L', 'cybersecurity'),
  ('00000000-0000-4000-8000-000000000036', 'Copy',  '21-cy-cs-001', '200L', 'cybersecurity'),
  ('00000000-0000-4000-8000-000000000037', 'Dayo',  NULL,           '200L', 'cybersecurity');
INSERT INTO public.user_roles(user_id, role) VALUES
  ('00000000-0000-4000-8000-000000000031', 'admin'),
  ('00000000-0000-4000-8000-000000000032', 'lecturer'), ('00000000-0000-4000-8000-000000000033', 'lecturer');
INSERT INTO public.course_offerings(id, course_code, department, level, academic_session)
  VALUES ('00000000-0000-4000-8000-0000000000a1', 'CYB 999', 'cybersecurity', '200L', '2026/2027');
INSERT INTO public.offering_lecturers(offering_id, lecturer_id)
  VALUES ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000032');
INSERT INTO public.class_sessions(id, offering_id, closes_at, checkin_code, created_by, status, opened_at) VALUES
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', now() + interval '1 hour', 'AAAA', '00000000-0000-4000-8000-000000000032', 'open', now());
GRANT SELECT ON public.attendance_records TO authenticated;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000034';
DO $$ BEGIN ASSERT (SELECT ok FROM public.check_in('00000000-0000-4000-8000-0000000000b1', 'AAAA', 'device-ada')), 'Ada check-in'; END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000035';
DO $$ BEGIN ASSERT (SELECT ok FROM public.check_in('00000000-0000-4000-8000-0000000000b1', 'AAAA', 'device-bayo')), 'Bayo check-in'; END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000036';
DO $$ BEGIN ASSERT (SELECT ok FROM public.check_in('00000000-0000-4000-8000-0000000000b1', 'AAAA', 'device-copy')), 'Copy check-in'; END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000037';
DO $$ BEGIN ASSERT (SELECT ok FROM public.check_in('00000000-0000-4000-8000-0000000000b1', 'AAAA', 'device-dayo')), 'Dayo check-in'; END $$;

-- A second class, on Dayo's phone: the owner closes the first one for them.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000032';
UPDATE public.class_sessions SET status = 'closed' WHERE id = '00000000-0000-4000-8000-0000000000b1';
INSERT INTO public.class_sessions(id, offering_id, closes_at, checkin_code, created_by)
  VALUES ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', now() + interval '1 hour', 'BBBB', '00000000-0000-4000-8000-000000000032');
RESET ROLE;
UPDATE public.attendance_records SET marked_at = now() - interval '7 days';
DELETE FROM public.student_devices WHERE student_id = '00000000-0000-4000-8000-000000000035';
UPDATE public.profiles SET reg_number = '21/CY/CS/009' WHERE id = '00000000-0000-4000-8000-000000000037';
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000035';
DO $$ BEGIN ASSERT (SELECT ok FROM public.check_in('00000000-0000-4000-8000-0000000000b2', 'BBBB', 'device-dayo')), 'Bayo on Dayo phone'; END $$;
RESET ROLE;
UPDATE public.profiles SET reg_number = '21/CY/CS/010' WHERE id = '00000000-0000-4000-8000-000000000034';
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000034';
DO $$ BEGIN ASSERT (SELECT ok FROM public.check_in('00000000-0000-4000-8000-0000000000b2', 'BBBB', 'device-ada')), 'Ada second check-in'; END $$;

-- Students see and do nothing here.
DO $$ DECLARE r uuid := (SELECT id FROM public.attendance_records WHERE student_id = auth.uid() LIMIT 1); BEGIN
  ASSERT (SELECT count(*) FROM public.session_checkin_signals('00000000-0000-4000-8000-0000000000b1')) = 0, 'Student read the signals';
  ASSERT NOT (SELECT ok FROM public.record_room_check(r, TRUE, TRUE)), 'Student ran a room check';
  ASSERT NOT (SELECT ok FROM public.set_session_headcount('00000000-0000-4000-8000-0000000000b1', 9)), 'Student set a headcount';
  ASSERT (SELECT count(*) FROM public.offering_room_checks('00000000-0000-4000-8000-0000000000a1')) = 0, 'Student read room checks';
  ASSERT (SELECT count(*) FROM public.admin_reg_accounts()) = 0, 'Student read reg accounts';
  ASSERT NOT (SELECT ok FROM public.admin_confirm_reg(auth.uid(), TRUE)), 'Student confirmed a number';
  BEGIN PERFORM 1 FROM public.reg_confirmations; RAISE EXCEPTION 'Student read confirmations';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.room_checks(record_id, seen) VALUES (r, TRUE); RAISE EXCEPTION 'Student wrote a room check';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
-- Nor does a lecturer of another course.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000033';
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.session_checkin_signals('00000000-0000-4000-8000-0000000000b1')) = 0, 'Other lecturer read the signals';
  ASSERT NOT (SELECT ok FROM public.set_session_headcount('00000000-0000-4000-8000-0000000000b1', 9)), 'Other lecturer set a headcount';
END $$;

-- The lecturer of the class.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000032';
CREATE TEMP TABLE sig AS SELECT ar.student_id, ar.session_id, s.* FROM (
    SELECT * FROM public.session_checkin_signals('00000000-0000-4000-8000-0000000000b1')
    UNION ALL SELECT * FROM public.session_checkin_signals('00000000-0000-4000-8000-0000000000b2')) s
  JOIN public.attendance_records ar ON ar.id = s.record_id;
DO $$ DECLARE v record; BEGIN
  SELECT * INTO v FROM sig WHERE session_id::text LIKE '%b2' AND student_id::text LIKE '%35';
  ASSERT v.shared_device AND v.new_device AND NOT v.reg_changed AND v.reg_status = 'unconfirmed', 'Bayo signals: ' || v::text;
  SELECT * INTO v FROM sig WHERE session_id::text LIKE '%b2' AND student_id::text LIKE '%34';
  ASSERT NOT v.shared_device AND NOT v.new_device AND v.reg_changed, 'Ada signals: ' || v::text;
  SELECT * INTO v FROM sig WHERE session_id::text LIKE '%b1' AND student_id::text LIKE '%34';
  ASSERT v.reg_status = 'shared' AND NOT v.reg_changed AND NOT v.new_device, 'Ada first class: ' || v::text;
  SELECT * INTO v FROM sig WHERE session_id::text LIKE '%b1' AND student_id::text LIKE '%37';
  ASSERT v.reg_status = 'missing', 'Dayo first class: ' || v::text;
END $$;
DO $$ DECLARE bayo uuid := (SELECT record_id FROM sig WHERE session_id::text LIKE '%b2' AND student_id::text LIKE '%35');
              ada1 uuid := (SELECT record_id FROM sig WHERE session_id::text LIKE '%b1' AND student_id::text LIKE '%34'); r record; BEGIN
  ASSERT (SELECT ok FROM public.record_room_check(bayo, FALSE)), 'Not here refused';
  ASSERT (SELECT status FROM public.attendance_records WHERE id = bayo) = 'absent', 'Not marked absent';
  ASSERT (SELECT ok FROM public.record_room_check(bayo, TRUE)), 'Undo refused';
  ASSERT (SELECT status FROM public.attendance_records WHERE id = bayo) = 'present', 'Undo did not restore';
  SELECT * INTO r FROM public.record_room_check(bayo, TRUE, TRUE);
  ASSERT r.ok, 'ID check refused: ' || r.message;
  SELECT * INTO r FROM public.record_room_check(ada1, TRUE, TRUE);
  ASSERT NOT r.ok AND r.message LIKE '%has changed since%', 'Confirmed a number that changed: ' || r.message;
  ASSERT (SELECT ok FROM public.set_session_headcount('00000000-0000-4000-8000-0000000000b2', 1)), 'Headcount refused';
  SELECT * INTO r FROM public.offering_room_checks('00000000-0000-4000-8000-0000000000a1') WHERE session_id::text LIKE '%b2';
  ASSERT r.headcount = 1 AND r.seen = 1 AND r.not_seen = 0, 'Register summary: ' || r::text;
END $$;

-- Bayo's number is now Bayo's, in any spelling.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000035';
DO $$ BEGIN
  UPDATE public.profiles SET full_name = 'Bayo A.' WHERE id = auth.uid();
  UPDATE public.profiles SET reg_number = '21-CY-CS-002' WHERE id = auth.uid();
  BEGIN UPDATE public.profiles SET reg_number = '21/CY/CS/777' WHERE id = auth.uid(); RAISE EXCEPTION 'Changed a confirmed number';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN UPDATE public.profiles SET reg_number = NULL WHERE id = auth.uid(); RAISE EXCEPTION 'Cleared a confirmed number';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000037';
DO $$ BEGIN
  BEGIN UPDATE public.profiles SET reg_number = '21 cy cs 002' WHERE id = auth.uid(); RAISE EXCEPTION 'Took a confirmed number';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE public.profiles SET reg_number = '21/CY/CS/010' WHERE id = auth.uid();
END $$;

-- The admin settles a number two accounts carry (Ada and Dayo: 010).
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000031';
-- aal2: signed in with the second step, which admin functions may require.
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000031","role":"authenticated","aal":"aal2"}';
DO $$ DECLARE r record; BEGIN
  ASSERT (SELECT count(*) FROM public.admin_reg_accounts()) = 2, 'Clash not listed';
  ASSERT (SELECT confirmed FROM public.admin_reg_accounts('21cycs002')), 'Lookup by number';
  SELECT * INTO r FROM public.admin_confirm_reg('00000000-0000-4000-8000-000000000034', TRUE);
  ASSERT r.ok AND r.message LIKE '%1 other account.', r.message;
  ASSERT (SELECT count(*) FROM public.admin_reg_accounts()) = 0, 'Clash still listed';
END $$;
RESET ROLE;
DO $$ BEGIN
  ASSERT (SELECT reg_number FROM public.profiles WHERE id::text LIKE '%37') IS NULL, 'Other account kept the number';
  ASSERT (SELECT count(*) FROM public.attendance_audit WHERE new_row->>'manual_reason' LIKE '%room check') = 2, 'Room check not audited';
END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN ASSERT (SELECT ok FROM public.admin_confirm_reg('00000000-0000-4000-8000-000000000034', FALSE)), 'Undo confirmation'; END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000034';
UPDATE public.profiles SET reg_number = '21/CY/CS/011' WHERE id = auth.uid();
RESET ROLE;
-- Deleting an account leaves nothing behind.
DELETE FROM public.attendance_records WHERE student_id::text LIKE '%35';
DELETE FROM auth.users WHERE id::text LIKE '%35';
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT 1 FROM public.reg_confirmations WHERE student_id::text LIKE '%35'), 'Confirmation outlived the account';
  ASSERT (SELECT count(*) FROM public.room_checks) = 1, 'Room check outlived the record';
END $$;
ROLLBACK;
\echo 'attendance_room_checks: all passed'
