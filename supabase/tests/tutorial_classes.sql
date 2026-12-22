-- Disposable migrated database only. Uses the Supabase auth schema and roles.
-- Needs 20260827000000_rate_limits.sql and 20261216000000_tutorial_classes.sql.
\set ON_ERROR_STOP on
BEGIN;
-- 21 = lecturer (tutor), 22 and 23 = students, 24 = another lecturer
INSERT INTO auth.users(id) VALUES
  ('00000000-0000-4000-8000-000000000021'), ('00000000-0000-4000-8000-000000000022'),
  ('00000000-0000-4000-8000-000000000023'), ('00000000-0000-4000-8000-000000000024');
INSERT INTO public.profiles(id, full_name, level) VALUES
  ('00000000-0000-4000-8000-000000000021', 'Tutor', '100L'), ('00000000-0000-4000-8000-000000000022', 'Ada', '100L'),
  ('00000000-0000-4000-8000-000000000023', 'Bayo', '100L'), ('00000000-0000-4000-8000-000000000024', 'Other', '100L');
INSERT INTO public.user_roles(user_id, role) VALUES
  ('00000000-0000-4000-8000-000000000021', 'lecturer'), ('00000000-0000-4000-8000-000000000024', 'lecturer');
CREATE TEMP TABLE ids(label text PRIMARY KEY, id uuid, code text);
GRANT SELECT, INSERT ON ids TO authenticated;

SET LOCAL ROLE authenticated;

-- A student cannot open a class or touch the tables directly.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000022';
DO $$ BEGIN
  BEGIN
    PERFORM public.tutor_create_class('Not allowed');
    RAISE EXCEPTION 'Student opened a class';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM 1 FROM public.class_events;
    RAISE EXCEPTION 'Student read class_events directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- The tutor opens a class and sets two rooms.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000021';
INSERT INTO ids SELECT 'c', (r->>'id')::uuid, r->>'join_code'
  FROM (SELECT public.tutor_create_class('CYB tutorial') AS r) x;
DO $$ BEGIN
  ASSERT public.tutor_set_class_tasks((SELECT id FROM ids WHERE label = 'c'),
    ARRAY['sec-intro', 'sec-encoding', 'sec-intro']) = 2, 'Duplicate task not collapsed';
END $$;

-- Two students join; one reports work in and out of the class's rooms.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000022';
DO $$ BEGIN
  PERFORM public.student_join_class(lower((SELECT code FROM ids WHERE label = 'c')));
  ASSERT public.student_report_class_event('sec-intro', 'opened') = 1, 'Task event not recorded';
  ASSERT public.student_report_class_event('sec-intro', 'step', 'learn-1') = 1, 'Step not recorded';
  ASSERT public.student_report_class_event('sec-intro', 'flag_wrong') = 1, 'Wrong flag not recorded';
  ASSERT public.student_report_class_event('sec-hashing', 'opened') = 0, 'Room outside the class was recorded';
  ASSERT public.student_report_class_event('sec-intro', 'stuck', 'flag') = 1, 'Stuck not recorded';
  ASSERT jsonb_array_length(public.student_my_classes()) = 1, 'Student does not see their class';
  ASSERT (public.student_my_classes()->0->'stuck'->>'step_key') = 'flag', 'Stuck state not returned';
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000023';
DO $$ BEGIN
  PERFORM public.student_join_class((SELECT code FROM ids WHERE label = 'c'));
  BEGIN
    PERFORM public.tutor_class_board((SELECT id FROM ids WHERE label = 'c'));
    RAISE EXCEPTION 'Student read the tutor board';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  ASSERT public.student_join_class('ZZZZZZ')->>'error' = 'not_found', 'Joined with a wrong code';
  -- Wrong guesses are charged: the limit (10 per 10 min) holds.
  FOR i IN 1..8 LOOP PERFORM public.student_join_class('ZZZZZZ'); END LOOP;
  BEGIN
    PERFORM public.student_join_class('ZZZZZZ');
    RAISE EXCEPTION 'Wrong guesses were not rate limited';
  EXCEPTION WHEN program_limit_exceeded THEN NULL; END;
END $$;

-- Another lecturer cannot see or change this class.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000024';
DO $$ BEGIN
  BEGIN
    PERFORM public.tutor_class_board((SELECT id FROM ids WHERE label = 'c'));
    RAISE EXCEPTION 'Another lecturer read the board';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  ASSERT (SELECT count(*) FROM public.tutor_my_classes()) = 0, 'Another lecturer listed the class';
END $$;

-- The tutor's board shows both students and Ada's work.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000021';
DO $$ DECLARE b jsonb; BEGIN
  b := public.tutor_class_board((SELECT id FROM ids WHERE label = 'c'));
  ASSERT jsonb_array_length(b->'members') = 2, 'Board members wrong';
  ASSERT jsonb_array_length(b->'cells') = 1, 'Board cells wrong';
  ASSERT (b->'cells'->0->>'flag_wrong')::int = 1, 'Wrong-flag count missing';
  ASSERT (b->'cells'->0->>'steps')::int = 1, 'Step count missing';
  ASSERT (SELECT count(*) FROM jsonb_array_elements(b->'members') m WHERE m->'stuck' <> 'null'::jsonb) = 1, 'Stuck flag missing';
  PERFORM public.tutor_send_class_message((SELECT id FROM ids WHERE label = 'c'), NULL, 'Start with room 1');
  PERFORM public.tutor_send_class_message((SELECT id FROM ids WHERE label = 'c'),
    '00000000-0000-4000-8000-000000000022', 'Check the hint');
END $$;

-- Bayo sees the class message but not Ada's private one.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000023';
DO $$ BEGIN
  ASSERT jsonb_array_length(public.student_my_classes()->0->'messages') = 1, 'Private message leaked';
END $$;

-- The Linux Lab as a class task: no migration, the id is a task like a room.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000021';
DO $$ BEGIN
  ASSERT public.tutor_set_class_tasks((SELECT id FROM ids WHERE label = 'c'), ARRAY['sec-intro', 'linux-lab']) = 2,
    'Linux Lab not accepted as a task';
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000023';
DO $$ BEGIN
  ASSERT public.student_report_class_event('linux-lab', 'opened') = 1, 'Lab opened not recorded';
  ASSERT public.student_report_class_event('linux-lab', 'step', 'permissions') = 1, 'Mission not recorded';
  PERFORM public.student_report_class_event('linux-lab', 'step', 'permissions');  -- solved twice counts once
  PERFORM public.student_report_class_event('linux-lab', 'step', 'base64');
  PERFORM public.student_report_class_event('linux-lab', 'flag_wrong');
  PERFORM public.student_report_class_event('linux-lab', 'flag_wrong');
  ASSERT public.student_report_class_event('linux-lab', 'stuck', 'auth-log') = 1, 'Lab stuck not recorded';
  -- A wrong answer carries no text: the function has nowhere to put one.
  ASSERT public.student_report_class_event('linux-lab', 'flag_wrong', 'ARETE{guess}') = 1, 'Wrong answer with a step dropped';
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000021';
DO $$ DECLARE b jsonb; c jsonb; BEGIN
  b := public.tutor_class_board((SELECT id FROM ids WHERE label = 'c'));
  ASSERT b->'tasks' = '["sec-intro", "linux-lab"]'::jsonb, 'Task order wrong';
  SELECT x INTO c FROM jsonb_array_elements(b->'cells') x WHERE x->>'module_id' = 'linux-lab';
  ASSERT (c->>'steps')::int = 2, 'Missions solved should count distinct missions';
  ASSERT (c->>'flag_wrong')::int = 3, 'Wrong answers should be counted';
  ASSERT (c->>'solved')::boolean = false, 'Lab marked solved too early';
  ASSERT (SELECT m->'stuck'->>'step_key' FROM jsonb_array_elements(b->'members') m
          WHERE m->>'student_id' = '00000000-0000-4000-8000-000000000023') = 'auth-log', 'Stuck mission missing';
END $$;
-- Read the table itself (students and tutors cannot) to prove no wrong answer kept any text.
RESET ROLE;
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT 1 FROM public.class_events WHERE kind = 'flag_wrong' AND step_key IS NOT NULL),
    'A wrong answer kept text';
END $$;
SET LOCAL ROLE authenticated;

-- Ada leaves: her events go with her.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000022';
DO $$ BEGIN
  PERFORM public.student_leave_class((SELECT id FROM ids WHERE label = 'c'));
  ASSERT public.student_report_class_event('sec-intro', 'opened') = 0, 'Reported after leaving';
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000021';
DO $$ DECLARE b jsonb; BEGIN
  b := public.tutor_class_board((SELECT id FROM ids WHERE label = 'c'));
  ASSERT jsonb_array_length(b->'members') = 1, 'Leaver still on the board';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(b->'cells') x
              WHERE x->>'student_id' = '00000000-0000-4000-8000-000000000022'), 'Leaver events kept';
  PERFORM public.tutor_set_class_closed((SELECT id FROM ids WHERE label = 'c'), true);
END $$;

-- A closed class takes no events and no new members.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000023';
DO $$ BEGIN
  ASSERT public.student_report_class_event('sec-intro', 'opened') = 0, 'Closed class recorded an event';
  ASSERT jsonb_array_length(public.student_my_classes()) = 0, 'Closed class still listed';
END $$;

ROLLBACK;
