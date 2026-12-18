-- Class tutors: people an admin approves to run tutorial classes without being
-- a lecturer or an admin (independent cybersecurity tutors, a senior student
-- running a revision class). Apply after 20261216000000_tutorial_classes.sql.
-- Safe to re-run.
--
-- A separate table, never a user_roles value, for the same reason as course
-- reps and academic aides: a user_roles row means staff (attendance, rosters,
-- every lecturer screen), and a tutor gets none of that. Being a class tutor
-- grants exactly one thing: can_run_classes(), which every tutor_* function
-- already checks. A tutor still reaches only the classes they created.
--
-- Students can read whether THEY are a tutor (to show "Run a Class"), nobody
-- else's row. Only an admin approves or removes one. Removing a tutor keeps
-- their classes and members, but every tutor_* function refuses them until
-- they are approved again.

CREATE TABLE IF NOT EXISTS public.class_tutors (
  user_id     UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  note        TEXT CHECK (note IS NULL OR char_length(note) <= 200),
  approved_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.class_tutors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.class_tutors FROM anon, authenticated;
GRANT SELECT ON public.class_tutors TO authenticated;

DROP POLICY IF EXISTS "class_tutors_read_own" ON public.class_tutors;
CREATE POLICY "class_tutors_read_own" ON public.class_tutors
  FOR SELECT TO authenticated USING (user_id = auth.uid());


-- Who may teach: a lecturer, an admin, or an approved class tutor.
CREATE OR REPLACE FUNCTION public.can_run_classes()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role IN ('lecturer', 'admin'))
      OR EXISTS (SELECT 1 FROM class_tutors WHERE user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.can_run_classes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_run_classes() TO authenticated;

-- Every tutor_* function on an existing class goes through assert_class_tutor().
-- In 20261216 it only checked tutor_id = auth.uid(), so a tutor removed above
-- could still read the board (names and reg numbers), send messages and reopen
-- their old classes. It now also requires can_run_classes(): removing a tutor,
-- or a lecturer losing their role, really does shut them out of their classes.
--
-- NOTE: 20261216000000 defines can_run_classes(), assert_class_tutor() and
-- tutor_create_class() too. Re-running that file after this one silently drops
-- class tutors again, so re-run this file after it whenever 20261216 is re-run.
CREATE OR REPLACE FUNCTION public.assert_class_tutor(p_class UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_run_classes() OR NOT EXISTS (
    SELECT 1 FROM tutorial_classes WHERE id = p_class AND tutor_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'not the tutor of this class' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.assert_class_tutor(UUID) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.tutor_create_class(p_title TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code TEXT;
  v_row  tutorial_classes;
BEGIN
  IF NOT public.can_run_classes() THEN
    RAISE EXCEPTION 'only lecturers, admins and approved class tutors can run a class' USING ERRCODE = '42501';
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



-- Approve (p_on = true) or remove (false) a class tutor. Admins only.
CREATE OR REPLACE FUNCTION public.admin_set_class_tutor(p_user_id UUID, p_on BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RETURN QUERY SELECT FALSE, 'Only an admin can approve class tutors.'; RETURN;
  END IF;
  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN QUERY SELECT FALSE, 'No such account.'; RETURN;
  END IF;
  IF p_on IS NOT TRUE THEN
    DELETE FROM class_tutors WHERE user_id = p_user_id;
    RETURN QUERY SELECT TRUE, 'No longer a class tutor. Their classes stay, but they cannot open them until approved again.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM user_roles WHERE user_id = p_user_id AND role IN ('lecturer', 'admin')) THEN
    RETURN QUERY SELECT FALSE, 'Lecturers and admins can already run classes.'; RETURN;
  END IF;
  IF p_note IS NOT NULL AND char_length(p_note) > 200 THEN
    RETURN QUERY SELECT FALSE, 'Keep the note under 200 characters.'; RETURN;
  END IF;

  INSERT INTO class_tutors (user_id, note, approved_by)
  VALUES (p_user_id, NULLIF(trim(p_note), ''), auth.uid())
  ON CONFLICT (user_id) DO UPDATE
    SET note = EXCLUDED.note, approved_by = EXCLUDED.approved_by, approved_at = now();
  RETURN QUERY SELECT TRUE, 'Now a class tutor. They will see Run a Class under More.';
END $$;
REVOKE ALL ON FUNCTION public.admin_set_class_tutor(UUID, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_class_tutor(UUID, BOOLEAN, TEXT) TO authenticated;


CREATE OR REPLACE FUNCTION public.admin_list_class_tutors()
RETURNS TABLE (id UUID, email TEXT, full_name TEXT, note TEXT, approved_at TIMESTAMPTZ, open_classes INTEGER)
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN RETURN; END IF;
  RETURN QUERY
    SELECT t.user_id, u.email::TEXT, p.full_name, t.note, t.approved_at,
      (SELECT count(*)::INTEGER FROM tutorial_classes c WHERE c.tutor_id = t.user_id AND c.closed_at IS NULL)
    FROM class_tutors t
    JOIN auth.users u ON u.id = t.user_id
    LEFT JOIN profiles p ON p.id = t.user_id
    ORDER BY t.approved_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.admin_list_class_tutors() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_class_tutors() TO authenticated;

NOTIFY pgrst, 'reload schema';
