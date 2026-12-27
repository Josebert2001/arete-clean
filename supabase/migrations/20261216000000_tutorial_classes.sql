-- --- Tutorial classes: a tutor sets security rooms and watches the class work -
-- Run manually in the Supabase SQL editor, AFTER 20260924000000_attendance_admin.sql
-- (is_admin, user_roles) and 20260827000000_rate_limits.sql (consume_rate_limit).
-- Idempotent: safe to re-run.
--
-- A tutor (a lecturer or an admin) opens a class and gets a six-character join
-- code. Students join with the code, see the tasks the tutor set (security
-- rooms), and while the class is open their work on THOSE rooms is reported:
-- room opened, step ticked, quiz score, a wrong flag (never the text typed),
-- the flag solved, and "I'm stuck". The tutor's board reads those events.
--
-- WHAT IS NOT REPORTED: anything outside an open class's tasks, private step
-- notes, reading progress, AI tutor chats. The student's own progress records
-- (user_progress) are untouched; this is a separate, append-only log.
--
-- ACCESS: no table here is granted to `authenticated`. Every read and write is
-- a SECURITY DEFINER function that checks the caller: a tutor reaches only the
-- classes they created, a student only their own membership and events.
-- Leaving a class, or being removed from it, deletes that student's events in
-- it. Deleting a class deletes everything in it.

-- === 1. Tables ==============================================================

-- Not for re-running: 20261218000000_class_tutors.sql replaced part of
-- this file, and running it again would bring the older, weaker version back.
DO $$ BEGIN
  IF to_regclass('public.class_tutors') IS NOT NULL THEN
    RAISE EXCEPTION 'This file was replaced by 20261218000000_class_tutors.sql. Nothing was changed.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.tutorial_classes (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title      TEXT        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 80),
  join_code  TEXT        NOT NULL UNIQUE CHECK (join_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  tutor_id   UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tutorial_classes_tutor_idx ON public.tutorial_classes (tutor_id);

CREATE TABLE IF NOT EXISTS public.class_tasks (
  class_id  UUID     NOT NULL REFERENCES public.tutorial_classes(id) ON DELETE CASCADE,
  module_id TEXT     NOT NULL CHECK (module_id ~ '^[a-z0-9-]{1,64}$'),
  track     TEXT     NOT NULL DEFAULT 'security' CHECK (track = 'security'),
  position  SMALLINT NOT NULL,
  PRIMARY KEY (class_id, module_id)
);

CREATE TABLE IF NOT EXISTS public.class_members (
  class_id   UUID        NOT NULL REFERENCES public.tutorial_classes(id) ON DELETE CASCADE,
  student_id UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (class_id, student_id)
);
CREATE INDEX IF NOT EXISTS class_members_student_idx ON public.class_members (student_id);

CREATE TABLE IF NOT EXISTS public.class_events (
  id         BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class_id   UUID        NOT NULL REFERENCES public.tutorial_classes(id) ON DELETE CASCADE,
  student_id UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id  TEXT        NOT NULL CHECK (module_id ~ '^[a-z0-9-]{1,64}$'),
  kind       TEXT        NOT NULL CHECK (kind IN ('opened', 'step', 'quiz', 'flag_wrong', 'flag_solved', 'stuck', 'unstuck')),
  step_key   TEXT        CHECK (step_key IS NULL OR step_key ~ '^[a-z0-9-]{1,32}$'),
  score      SMALLINT    CHECK (score IS NULL OR score BETWEEN 0 AND 500),
  total      SMALLINT    CHECK (total IS NULL OR total BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS class_events_board_idx ON public.class_events (class_id, student_id, module_id);

CREATE TABLE IF NOT EXISTS public.class_messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id   UUID        NOT NULL REFERENCES public.tutorial_classes(id) ON DELETE CASCADE,
  student_id UUID        REFERENCES auth.users(id) ON DELETE CASCADE,  -- NULL = the whole class
  body       TEXT        NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS class_messages_class_idx ON public.class_messages (class_id, created_at DESC);

ALTER TABLE public.tutorial_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_tasks      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_events     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_messages   ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tutorial_classes, public.class_tasks, public.class_members,
              public.class_events, public.class_messages FROM anon, authenticated;


-- === 2. Who may teach =======================================================
-- A lecturer or an admin. A learning_mode or a profile field never grants it.
CREATE OR REPLACE FUNCTION public.can_run_classes()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role IN ('lecturer', 'admin'));
$$;
REVOKE ALL ON FUNCTION public.can_run_classes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_run_classes() TO authenticated;

-- Raises unless the caller created this class. Not callable from the API.
CREATE OR REPLACE FUNCTION public.assert_class_tutor(p_class UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM tutorial_classes WHERE id = p_class AND tutor_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'not the tutor of this class' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.assert_class_tutor(UUID) FROM PUBLIC;


-- === 3. Tutor functions =====================================================
CREATE OR REPLACE FUNCTION public.tutor_create_class(p_title TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code TEXT;
  v_row  tutorial_classes;
BEGIN
  IF NOT public.can_run_classes() THEN
    RAISE EXCEPTION 'only lecturers and admins can run a class' USING ERRCODE = '42501';
  END IF;
  IF (SELECT count(*) FROM tutorial_classes WHERE tutor_id = auth.uid() AND closed_at IS NULL) >= 20 THEN
    RAISE EXCEPTION 'close some of your open classes first (20 at most)' USING ERRCODE = '22023';
  END IF;
  FOR attempt IN 1..10 LOOP
    v_code := '';
    FOR i IN 1..6 LOOP
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::INT, 1);
    END LOOP;
    BEGIN
      INSERT INTO tutorial_classes (title, join_code, tutor_id)
      VALUES (btrim(p_title), v_code, auth.uid())
      RETURNING * INTO v_row;
      RETURN jsonb_build_object('id', v_row.id, 'title', v_row.title, 'join_code', v_row.join_code);
    EXCEPTION WHEN unique_violation THEN
      NULL;  -- code collision: draw again
    END;
  END LOOP;
  RAISE EXCEPTION 'could not draw a free join code, try again';
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_create_class(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_create_class(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.tutor_my_classes()
RETURNS TABLE (id UUID, title TEXT, join_code TEXT, created_at TIMESTAMPTZ, closed_at TIMESTAMPTZ,
  members INTEGER, tasks INTEGER)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT c.id, c.title, c.join_code, c.created_at, c.closed_at,
         (SELECT count(*)::INTEGER FROM class_members m WHERE m.class_id = c.id),
         (SELECT count(*)::INTEGER FROM class_tasks t WHERE t.class_id = c.id)
  FROM tutorial_classes c
  WHERE c.tutor_id = auth.uid()
  ORDER BY c.closed_at IS NOT NULL, c.created_at DESC
  LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.tutor_my_classes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_my_classes() TO authenticated;

-- Replaces the class's task list with p_modules, in that order (30 at most).
CREATE OR REPLACE FUNCTION public.tutor_set_class_tasks(p_class UUID, p_modules TEXT[])
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_count INTEGER;
BEGIN
  PERFORM public.assert_class_tutor(p_class);
  IF coalesce(array_length(p_modules, 1), 0) > 30 THEN
    RAISE EXCEPTION 'a class can have 30 tasks at most' USING ERRCODE = '22023';
  END IF;
  DELETE FROM class_tasks WHERE class_id = p_class;
  INSERT INTO class_tasks (class_id, module_id, position)
  SELECT p_class, m, min(ord)::SMALLINT
  FROM unnest(coalesce(p_modules, '{}')) WITH ORDINALITY AS u(m, ord)
  GROUP BY m;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_set_class_tasks(UUID, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_set_class_tasks(UUID, TEXT[]) TO authenticated;

-- Close (students stop reporting and cannot join) or reopen a class.
CREATE OR REPLACE FUNCTION public.tutor_set_class_closed(p_class UUID, p_closed BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM public.assert_class_tutor(p_class);
  UPDATE tutorial_classes SET closed_at = CASE WHEN p_closed THEN NOW() ELSE NULL END
  WHERE id = p_class;
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_set_class_closed(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_set_class_closed(UUID, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.tutor_delete_class(p_class UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM public.assert_class_tutor(p_class);
  DELETE FROM tutorial_classes WHERE id = p_class;
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_delete_class(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_delete_class(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.tutor_remove_class_member(p_class UUID, p_student UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM public.assert_class_tutor(p_class);
  DELETE FROM class_events   WHERE class_id = p_class AND student_id = p_student;
  DELETE FROM class_messages WHERE class_id = p_class AND student_id = p_student;
  DELETE FROM class_members  WHERE class_id = p_class AND student_id = p_student;
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_remove_class_member(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_remove_class_member(UUID, UUID) TO authenticated;

-- p_student NULL = to the whole class; otherwise to one member.
CREATE OR REPLACE FUNCTION public.tutor_send_class_message(p_class UUID, p_student UUID, p_body TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM public.assert_class_tutor(p_class);
  IF p_student IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM class_members WHERE class_id = p_class AND student_id = p_student
  ) THEN
    RAISE EXCEPTION 'that student is not in this class' USING ERRCODE = '22023';
  END IF;
  INSERT INTO class_messages (class_id, student_id, body) VALUES (p_class, p_student, btrim(p_body));
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_send_class_message(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_send_class_message(UUID, UUID, TEXT) TO authenticated;

-- Everything the live board needs, in one call. Raw counts per student and
-- room; the app turns them into a status (src/utils/classroom.js).
CREATE OR REPLACE FUNCTION public.tutor_class_board(p_class UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
DECLARE v JSONB;
BEGIN
  PERFORM public.assert_class_tutor(p_class);
  SELECT jsonb_build_object(
    'class', (SELECT jsonb_build_object('id', c.id, 'title', c.title, 'join_code', c.join_code,
                'created_at', c.created_at, 'closed_at', c.closed_at)
              FROM tutorial_classes c WHERE c.id = p_class),
    'tasks', coalesce((SELECT jsonb_agg(t.module_id ORDER BY t.position)
              FROM class_tasks t WHERE t.class_id = p_class), '[]'),
    'members', coalesce((SELECT jsonb_agg(jsonb_build_object(
                'student_id', m.student_id,
                'name', coalesce(p.full_name, 'Student'),
                'reg_number', p.reg_number,
                'joined_at', m.joined_at,
                'last_at', (SELECT max(e.created_at) FROM class_events e
                            WHERE e.class_id = p_class AND e.student_id = m.student_id),
                'stuck', (SELECT CASE WHEN s.kind = 'stuck' THEN jsonb_build_object(
                            'module_id', s.module_id, 'step_key', s.step_key, 'at', s.created_at) END
                          FROM class_events s
                          WHERE s.class_id = p_class AND s.student_id = m.student_id
                            AND s.kind IN ('stuck', 'unstuck')
                          ORDER BY s.created_at DESC, s.id DESC LIMIT 1)
              ) ORDER BY coalesce(p.full_name, 'Student'))
              FROM class_members m LEFT JOIN profiles p ON p.id = m.student_id
              WHERE m.class_id = p_class), '[]'),
    'cells', coalesce((SELECT jsonb_agg(jsonb_build_object(
                'student_id', g.student_id, 'module_id', g.module_id,
                'opened', g.opened, 'steps', g.steps, 'quiz_score', g.quiz_score,
                'quiz_total', g.quiz_total, 'flag_wrong', g.flag_wrong,
                'solved', g.solved, 'last_at', g.last_at))
              FROM (
                SELECT e.student_id, e.module_id,
                       bool_or(e.kind = 'opened') AS opened,
                       count(DISTINCT e.step_key) FILTER (WHERE e.kind = 'step') AS steps,
                       (array_agg(e.score ORDER BY e.created_at DESC) FILTER (WHERE e.kind = 'quiz'))[1] AS quiz_score,
                       (array_agg(e.total ORDER BY e.created_at DESC) FILTER (WHERE e.kind = 'quiz'))[1] AS quiz_total,
                       count(*) FILTER (WHERE e.kind = 'flag_wrong') AS flag_wrong,
                       bool_or(e.kind = 'flag_solved') AS solved,
                       max(e.created_at) AS last_at
                FROM class_events e
                JOIN class_members m ON m.class_id = e.class_id AND m.student_id = e.student_id
                WHERE e.class_id = p_class
                GROUP BY e.student_id, e.module_id
              ) g), '[]'),
    'messages', coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'student_id', x.student_id,
                'body', x.body, 'created_at', x.created_at) ORDER BY x.created_at DESC)
              FROM (SELECT * FROM class_messages WHERE class_id = p_class
                    ORDER BY created_at DESC LIMIT 20) x), '[]')
  ) INTO v;
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_class_board(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tutor_class_board(UUID) TO authenticated;


-- === 4. Student functions ===================================================
CREATE OR REPLACE FUNCTION public.student_join_class(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_class tutorial_classes;
  v_allowed BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'sign in to join a class' USING ERRCODE = '42501';
  END IF;
  -- Codes are guessable only by brute force; cap attempts per student.
  SELECT allowed INTO v_allowed FROM public.consume_rate_limit('class-join', 10, 600);
  IF NOT coalesce(v_allowed, TRUE) THEN
    RAISE EXCEPTION 'too many join attempts, wait a few minutes' USING ERRCODE = '54000';
  END IF;
  SELECT * INTO v_class FROM tutorial_classes
  WHERE join_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    AND closed_at IS NULL;
  -- A wrong code RETURNS rather than raises: raising would roll back the
  -- consume_rate_limit() charge above, and failed guesses would never count.
  IF v_class.id IS NULL THEN
    RETURN jsonb_build_object('error', 'not_found');
  END IF;
  IF v_class.tutor_id = auth.uid() THEN
    RAISE EXCEPTION 'you are the tutor of this class' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM class_members WHERE class_id = v_class.id) >= 300 THEN
    RAISE EXCEPTION 'this class is full' USING ERRCODE = '22023';
  END IF;
  INSERT INTO class_members (class_id, student_id) VALUES (v_class.id, auth.uid())
  ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('id', v_class.id, 'title', v_class.title);
END;
$$;
REVOKE ALL ON FUNCTION public.student_join_class(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_join_class(TEXT) TO authenticated;

-- Leaving deletes the student's events and private messages in that class.
CREATE OR REPLACE FUNCTION public.student_leave_class(p_class UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  DELETE FROM class_events   WHERE class_id = p_class AND student_id = auth.uid();
  DELETE FROM class_messages WHERE class_id = p_class AND student_id = auth.uid();
  DELETE FROM class_members  WHERE class_id = p_class AND student_id = auth.uid();
END;
$$;
REVOKE ALL ON FUNCTION public.student_leave_class(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_leave_class(UUID) TO authenticated;

-- The open classes the caller is in: tasks, messages for them or everyone,
-- and whether they have said they are stuck.
CREATE OR REPLACE FUNCTION public.student_my_classes()
RETURNS JSONB
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'title', c.title, 'joined_at', m.joined_at,
    'tutor', coalesce((SELECT p.full_name FROM profiles p WHERE p.id = c.tutor_id), 'Your tutor'),
    'tasks', coalesce((SELECT jsonb_agg(t.module_id ORDER BY t.position)
               FROM class_tasks t WHERE t.class_id = c.id), '[]'),
    'messages', coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'body', x.body,
               'to_me', x.student_id IS NOT NULL, 'created_at', x.created_at) ORDER BY x.created_at DESC)
               FROM (SELECT * FROM class_messages
                     WHERE class_id = c.id AND (student_id IS NULL OR student_id = auth.uid())
                     ORDER BY created_at DESC LIMIT 10) x), '[]'),
    'stuck', (SELECT CASE WHEN s.kind = 'stuck' THEN jsonb_build_object(
               'module_id', s.module_id, 'step_key', s.step_key) END
              FROM class_events s
              WHERE s.class_id = c.id AND s.student_id = auth.uid() AND s.kind IN ('stuck', 'unstuck')
              ORDER BY s.created_at DESC, s.id DESC LIMIT 1)
  ) ORDER BY m.joined_at DESC), '[]')
  FROM class_members m JOIN tutorial_classes c ON c.id = m.class_id
  WHERE m.student_id = auth.uid() AND c.closed_at IS NULL;
$$;
REVOKE ALL ON FUNCTION public.student_my_classes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_my_classes() TO authenticated;

-- Records one event in every OPEN class the caller is in that lists this room
-- as a task. Anything else is dropped, so nothing outside class time is kept.
-- Returns how many classes received it.
CREATE OR REPLACE FUNCTION public.student_report_class_event(
  p_module TEXT, p_kind TEXT, p_step TEXT DEFAULT NULL,
  p_score INTEGER DEFAULT NULL, p_total INTEGER DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_count INTEGER;
  v_allowed BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 0; END IF;
  IF p_kind NOT IN ('opened', 'step', 'quiz', 'flag_wrong', 'flag_solved', 'stuck', 'unstuck') THEN
    RAISE EXCEPTION 'unknown event kind' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM class_members m
    JOIN tutorial_classes c ON c.id = m.class_id AND c.closed_at IS NULL
    JOIN class_tasks t ON t.class_id = m.class_id AND t.module_id = p_module
    WHERE m.student_id = auth.uid()
  ) THEN
    RETURN 0;
  END IF;
  SELECT allowed INTO v_allowed FROM public.consume_rate_limit('class-events', 240, 600);
  IF NOT coalesce(v_allowed, TRUE) THEN RETURN 0; END IF;
  INSERT INTO class_events (class_id, student_id, module_id, kind, step_key, score, total)
  SELECT m.class_id, auth.uid(), p_module, p_kind,
         CASE WHEN p_kind IN ('step', 'stuck') THEN p_step END,
         CASE WHEN p_kind = 'quiz' THEN p_score END,
         CASE WHEN p_kind = 'quiz' THEN p_total END
  FROM class_members m
  JOIN tutorial_classes c ON c.id = m.class_id AND c.closed_at IS NULL
  JOIN class_tasks t ON t.class_id = m.class_id AND t.module_id = p_module
  WHERE m.student_id = auth.uid();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.student_report_class_event(TEXT, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_report_class_event(TEXT, TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

NOTIFY pgrst, 'reload schema';
