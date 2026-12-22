-- Disposable migrated database only. Uses the Supabase auth schema and roles.
-- Needs every migration up to 20261222151500_checked_class_answers.sql.
\set ON_ERROR_STOP on
BEGIN;
-- 41 = tutor, 42 and 43 = students
INSERT INTO auth.users(id) VALUES
  ('00000000-0000-4000-8000-000000000041'), ('00000000-0000-4000-8000-000000000042'),
  ('00000000-0000-4000-8000-000000000043');
INSERT INTO public.user_roles(user_id, role) VALUES ('00000000-0000-4000-8000-000000000041', 'lecturer');
-- Made-up answers, so this file gives no real one away.
INSERT INTO public.class_answers VALUES
  ('test-room', 'flag', encode(sha256('right'), 'hex')), ('test-lab', 'm-one', encode(sha256('one'), 'hex'));
CREATE TEMP TABLE ids(label text PRIMARY KEY, id uuid, code text);
GRANT SELECT, INSERT ON ids TO authenticated;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000041';
INSERT INTO ids SELECT 'c', (r->>'id')::uuid, r->>'join_code' FROM (SELECT public.tutor_create_class('Checked') AS r) x;
SELECT public.tutor_set_class_tasks((SELECT id FROM ids), ARRAY['test-room', 'test-lab', 'new-room']);

-- The hashes and the events cannot be reached directly.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000042';
DO $$ BEGIN
  BEGIN PERFORM 1 FROM public.class_answers; RAISE EXCEPTION 'Student read the hashes';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.class_events(class_id, student_id, module_id, kind, verified)
      SELECT id, auth.uid(), 'test-room', 'flag_solved', TRUE FROM ids;
    RAISE EXCEPTION 'Student wrote a checked solve';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  ASSERT public.student_submit_class_answer('test-room', 'flag', 'right') = 'ignored', 'Recorded before joining';
  PERFORM public.student_join_class((SELECT code FROM ids));
  ASSERT public.student_submit_class_answer('test-room', 'flag', 'nope') = 'wrong', 'Wrong answer accepted';
  ASSERT public.student_submit_class_answer('test-room', 'flag', NULL) = 'wrong', 'Empty answer accepted';
  ASSERT public.student_submit_class_answer('new-room', 'flag', 'x') = 'unknown', 'Unknown task not reported as such';
  ASSERT public.student_submit_class_answer('test-room', 'flag', ' right ') = 'recorded', 'Right answer refused';
  ASSERT public.student_submit_class_answer('test-lab', 'm-one', 'one') = 'recorded', 'Right mission refused';
  PERFORM public.student_submit_class_answer('test-lab', 'm-one', 'one');
END $$;

-- The other student only claims.
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000043';
DO $$ BEGIN
  PERFORM public.student_join_class((SELECT code FROM ids));
  ASSERT public.student_report_class_event('test-room', 'flag_solved') = 1, 'Older app versions must keep working';
  FOR i IN 1..60 LOOP PERFORM public.student_submit_class_answer('test-room', 'flag', i::text); END LOOP;
  ASSERT public.student_submit_class_answer('test-room', 'flag', 'right') = 'ignored', 'Tries are not limited';
END $$;

SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000041';
DO $$ DECLARE b jsonb; BEGIN
  b := public.tutor_class_board((SELECT id FROM ids));
  ASSERT (SELECT count(*) FROM jsonb_array_elements(b->'cells') x
    WHERE (x->>'student_id', x->>'module_id', x->>'solved', x->>'checked') IN (
      ('00000000-0000-4000-8000-000000000042', 'test-room', 'true', '1'),
      ('00000000-0000-4000-8000-000000000042', 'test-lab', 'false', '1'),
      ('00000000-0000-4000-8000-000000000043', 'test-room', 'true', '0'))) = 3, 'Board mixes checked and claimed: ' || (b->'cells')::text;
END $$;
ROLLBACK;
\echo checked_class_answers: OK
