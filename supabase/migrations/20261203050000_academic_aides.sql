-- --- Academic aides: the students who look after a class's notes -------------
-- Run manually in the Supabase SQL editor, AFTER 20261203040000_rep_upload_status.sql
-- (and so after 20261203000000 → 20261203020000, the class-notes migrations).
-- Idempotent: safe to re-run.
--
-- Needs the catalogue seed (supabase/seed/catalogue_courses.sql): an aide's
-- courses are the catalogue's courses for their department and level. An aide
-- cannot be appointed for a department + level the seed has no courses for.
--
-- WHY A NEW ROLE
--   Course reps now look after attendance and their cohort's lecturers only.
--   The academic side — sharing notes, fixing their OCR text, publishing them as
--   class notes, editing and withdrawing them — moves to an academic aide,
--   appointed by an admin for ONE department + level for ONE academic session,
--   exactly like a rep.
--
-- WHAT CHANGES
--   1. academic_aides, is_aide_for(), and the admin appoint / list / renew
--      functions, all mirroring course_reps.
--   2. course_materials.uploaded_as_aide: set only by api/extract.js (service
--      role) after is_aide_for() on the uploader's own token. From now on a
--      rep's upload is an ordinary student upload: no badge, no review queue.
--      uploaded_as_rep stays on the uploads that already have it — a record of
--      who shared them at the time — and those still go through the queue.
--   3. The class-note review functions (admin_*_class_note*) keep their names
--      and signatures, so the existing admin page keeps working, but now admit
--      a current aide for the courses in their scope as well as an admin.
--      Admins keep every power, everywhere, and can undo an aide's decision.
--
-- AN AIDE IS STILL A STUDENT. Like course_reps, the role is a separate table,
-- never a user_roles value: several checks treat any user_roles row as staff,
-- and an aide must not inherit lecturer powers over attendance.

-- ═══ 1. The role ════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.academic_aides (
  user_id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  department       TEXT        NOT NULL,
  level            TEXT        NOT NULL CHECK (level IN ('100L','200L','300L','400L')),
  academic_session TEXT        NOT NULL DEFAULT public.current_academic_session()
                               CHECK (academic_session ~ '^[0-9]{4}/[0-9]{4}$'
                                 AND split_part(academic_session, '/', 2)::INTEGER
                                   = split_part(academic_session, '/', 1)::INTEGER + 1),
  appointed_by     UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  appointed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- An aide reads their own row; admins read all. No client writes.
ALTER TABLE public.academic_aides ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "read own aide row or admin" ON public.academic_aides;
CREATE POLICY "read own aide row or admin" ON public.academic_aides
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
REVOKE ALL ON public.academic_aides FROM anon, authenticated, PUBLIC;
GRANT SELECT ON public.academic_aides TO authenticated;

CREATE OR REPLACE FUNCTION public.is_aide_for(p_department TEXT, p_level TEXT)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM academic_aides
    WHERE user_id = auth.uid() AND department = p_department AND level = p_level
      AND academic_session = current_academic_session())
    AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.is_aide_for(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_aide_for(TEXT, TEXT) TO authenticated;

-- May the caller review class notes for this course? An admin always; a
-- current aide when the course is in their department + level's catalogue and
-- its uploads live in their department's pool or the shared 'general' pool
-- (foundation courses such as GST 111, taken across departments).
-- p_department is course_materials.department / class_notes.department.
-- Lecturers and admins are never aides (admin_set_academic_aide and
-- admin_set_role refuse it). Both checks also ignore an aide row held by
-- someone with a staff role, so a row left over from before admin_set_role
-- learnt that rule grants nothing.
CREATE OR REPLACE FUNCTION public.can_curate_class_notes(p_department TEXT, p_course_code TEXT)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM academic_aides a
    JOIN catalogue_courses c ON c.department = a.department AND c.level = a.level
    WHERE a.user_id = auth.uid()
      AND a.academic_session = current_academic_session()
      AND c.course_code = p_course_code
      AND p_department IN (a.department, 'general')
      AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = a.user_id));
$$;
REVOKE ALL ON FUNCTION public.can_curate_class_notes(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_curate_class_notes(TEXT, TEXT) TO authenticated;

-- ═══ 2. Appointing aides ════════════════════════════════════════════════════
-- NULL department or level removes the aide. Their notes stay published: they
-- were reviewed when they went up, and an admin can withdraw any of them.
CREATE OR REPLACE FUNCTION public.admin_set_academic_aide(p_user_id UUID, p_department TEXT, p_level TEXT)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RETURN QUERY SELECT FALSE, 'Only an admin can appoint academic aides.'; RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN QUERY SELECT FALSE, 'No such account.'; RETURN;
  END IF;
  IF p_department IS NULL OR p_level IS NULL THEN
    DELETE FROM academic_aides WHERE user_id = p_user_id;
    RETURN QUERY SELECT TRUE, 'No longer an academic aide. Notes they published stay up.'; RETURN;
  END IF;
  IF p_level NOT IN ('100L','200L','300L','400L') THEN
    RETURN QUERY SELECT FALSE, 'Unknown level.'; RETURN;
  END IF;
  IF p_department = 'general' OR p_department !~ '^[a-zA-Z]+$' THEN
    RETURN QUERY SELECT FALSE, 'An academic aide needs a real department on their profile, not foundation mode.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM user_roles WHERE user_id = p_user_id) THEN
    RETURN QUERY SELECT FALSE, 'Lecturers and admins cannot be academic aides. Remove their role first.'; RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM catalogue_courses WHERE department = p_department AND level = p_level) THEN
    RETURN QUERY SELECT FALSE, 'No catalogue courses for that department and level. Run the catalogue seed first.'; RETURN;
  END IF;

  INSERT INTO academic_aides (user_id, department, level, academic_session, appointed_by)
  VALUES (p_user_id, p_department, p_level, current_academic_session(), auth.uid())
  ON CONFLICT (user_id) DO UPDATE
    SET department = EXCLUDED.department, level = EXCLUDED.level,
        academic_session = EXCLUDED.academic_session,
        appointed_by = EXCLUDED.appointed_by, appointed_at = now();
  RETURN QUERY SELECT TRUE, 'Now an academic aide.';
END $$;
REVOKE ALL ON FUNCTION public.admin_set_academic_aide(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_academic_aide(UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_academic_aides()
RETURNS TABLE (id UUID, email TEXT, full_name TEXT, reg_number TEXT,
  department TEXT, level TEXT, appointed_at TIMESTAMPTZ,
  academic_session TEXT, active BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN RETURN; END IF;
  RETURN QUERY
    SELECT a.user_id, u.email::TEXT, p.full_name, p.reg_number, a.department,
      a.level, a.appointed_at, a.academic_session,
      a.academic_session = current_academic_session()
    FROM academic_aides a
    JOIN auth.users u ON u.id = a.user_id
    LEFT JOIN profiles p ON p.id = a.user_id
    ORDER BY a.department, a.level, p.full_name NULLS LAST;
END $$;
REVOKE ALL ON FUNCTION public.admin_list_academic_aides() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_academic_aides() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_renew_academic_aide(p_user_id UUID, p_next_level BOOLEAN)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_aide academic_aides%ROWTYPE;
  v_level TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RETURN QUERY SELECT FALSE, 'Only an admin can renew academic aides.'; RETURN;
  END IF;
  IF p_next_level IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Choose whether to advance the level.'; RETURN;
  END IF;
  SELECT * INTO v_aide FROM academic_aides WHERE user_id = p_user_id FOR UPDATE;
  IF v_aide.user_id IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Academic aide not found.'; RETURN;
  END IF;
  IF v_aide.academic_session = current_academic_session() THEN
    RETURN QUERY SELECT FALSE, 'This academic aide already has an active term.'; RETURN;
  END IF;
  IF p_next_level AND v_aide.level = '400L' THEN
    RETURN QUERY SELECT FALSE, 'Cannot renew beyond 400L.'; RETURN;
  END IF;
  v_level := CASE WHEN p_next_level THEN (split_part(v_aide.level, 'L', 1)::INTEGER + 100)::TEXT || 'L'
    ELSE v_aide.level END;
  -- Reuse the appointment path so its guards apply.
  RETURN QUERY SELECT * FROM public.admin_set_academic_aide(p_user_id, v_aide.department, v_level);
END $$;
REVOKE ALL ON FUNCTION public.admin_renew_academic_aide(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_renew_academic_aide(UUID, BOOLEAN) TO authenticated;

-- admin_set_role(): a sitting aide cannot be made staff. Same as
-- 20260925000000_course_reps.sql plus the academic_aides check, so "lecturers
-- and admins cannot be aides" holds from the role side too.
CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id UUID, p_role TEXT)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT is_admin() THEN
    RETURN QUERY SELECT FALSE, 'Only an admin can change roles.'; RETURN;
  END IF;
  IF p_user_id = auth.uid() THEN
    RETURN QUERY SELECT FALSE, 'You cannot change your own role.'; RETURN;
  END IF;
  IF p_role IS NOT NULL AND p_role NOT IN ('lecturer', 'admin') THEN
    RETURN QUERY SELECT FALSE, 'Unknown role.'; RETURN;
  END IF;

  IF p_role IS NULL THEN
    DELETE FROM offering_lecturers WHERE lecturer_id = p_user_id;
    DELETE FROM user_roles WHERE user_id = p_user_id;
    RETURN QUERY SELECT TRUE, 'Role removed.'; RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM course_reps WHERE user_id = p_user_id) THEN
    RETURN QUERY SELECT FALSE, 'This person is a course rep. Remove them as rep first.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM academic_aides WHERE user_id = p_user_id) THEN
    RETURN QUERY SELECT FALSE, 'This person is an academic aide. Remove them as aide first.'; RETURN;
  END IF;

  INSERT INTO user_roles (user_id, role, granted_by)
  VALUES (p_user_id, p_role, auth.uid())
  ON CONFLICT (user_id) DO UPDATE
    SET role = EXCLUDED.role, granted_by = EXCLUDED.granted_by, granted_at = NOW();
  RETURN QUERY SELECT TRUE, CASE WHEN p_role = 'admin' THEN 'Now an admin.' ELSE 'Now a lecturer.' END;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_role(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_role(UUID, TEXT) TO authenticated;

-- ═══ 3. The aide badge on uploads ═══════════════════════════════════════════
ALTER TABLE public.course_materials
  ADD COLUMN IF NOT EXISTS uploaded_as_aide BOOLEAN NOT NULL DEFAULT FALSE;
GRANT SELECT (uploaded_as_aide) ON public.course_materials TO authenticated;

-- CREATE OR REPLACE VIEW may only append columns, so the new one goes last.
-- Everything above it is unchanged from 20261203000000_material_rep_badge.sql.
CREATE OR REPLACE VIEW public.course_materials_visible AS
  SELECT id, course_code, course_slug, department, display_name,
         file_path, file_size, file_type, description, extracted_text, uploaded_at,
         (uploaded_by = auth.uid()) AS uploaded_by_me,
         uploaded_as_rep,
         uploaded_as_aide
  FROM public.course_materials
  WHERE moderation_status = 'visible';
REVOKE ALL ON public.course_materials_visible FROM anon, PUBLIC;
GRANT SELECT ON public.course_materials_visible TO authenticated;

-- ═══ 4. Class-note review: admins, and aides within their courses ═══════════
-- Bodies as in 20261203020000_class_notes_editing.sql, with the admin-only
-- gate replaced by can_curate_class_notes() on every upload or note touched,
-- and aide uploads accepted beside the earlier rep uploads.

CREATE OR REPLACE FUNCTION public.admin_class_note_candidates()
RETURNS TABLE (material_id UUID, course_code TEXT, course_slug TEXT, department TEXT,
  display_name TEXT, description TEXT, extracted_text TEXT, uploaded_at TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT m.id, m.course_code, m.course_slug, m.department, m.display_name,
         m.description, m.extracted_text, m.uploaded_at
  FROM course_materials m
  WHERE (m.uploaded_as_aide OR m.uploaded_as_rep)
    AND m.extracted_text IS NOT NULL
    AND m.moderation_status = 'visible'
    AND NOT EXISTS (SELECT 1 FROM class_note_sources s WHERE s.material_id = m.id)
    AND public.can_curate_class_notes(m.department, m.course_code)
  ORDER BY m.uploaded_at
  LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.admin_class_note_candidates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_class_note_candidates() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_publish_class_note(
  p_material_ids UUID[], p_title TEXT, p_body TEXT
)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_title TEXT := btrim(coalesce(p_title, ''));
  v_body  TEXT := btrim(coalesce(p_body, ''));
  v_count INTEGER := coalesce(array_length(p_material_ids, 1), 0);
  v_first course_materials%ROWTYPE;
  v_note  UUID;
BEGIN
  IF v_count = 0 OR v_count > 20 THEN
    RETURN QUERY SELECT FALSE, 'Choose between 1 and 20 uploads.'; RETURN;
  END IF;
  IF (SELECT count(DISTINCT x) FROM unnest(p_material_ids) x) <> v_count OR array_position(p_material_ids, NULL) IS NOT NULL THEN
    RETURN QUERY SELECT FALSE, 'Each upload can be included once.'; RETURN;
  END IF;
  IF char_length(v_title) NOT BETWEEN 1 AND 200 THEN
    RETURN QUERY SELECT FALSE, 'Give the notes a title of up to 200 characters.'; RETURN;
  END IF;
  IF char_length(v_body) NOT BETWEEN 1 AND 50000 THEN
    RETURN QUERY SELECT FALSE, 'The notes must be between 1 and 50,000 characters.'; RETURN;
  END IF;

  -- Lock in a fixed order so two reviewers working on overlapping uploads
  -- queue instead of deadlocking.
  PERFORM 1 FROM course_materials WHERE id = ANY (p_material_ids) ORDER BY id FOR UPDATE;
  IF (SELECT count(*) FROM course_materials WHERE id = ANY (p_material_ids)) <> v_count THEN
    RETURN QUERY SELECT FALSE, 'One of those uploads no longer exists.'; RETURN;
  END IF;
  -- Scope before anything else about the uploads, so an aide learns nothing
  -- about another class's files from the refusals below.
  IF EXISTS (SELECT 1 FROM course_materials WHERE id = ANY (p_material_ids)
             AND NOT public.can_curate_class_notes(department, course_code)) THEN
    RETURN QUERY SELECT FALSE, 'Only an admin or this course''s academic aide can publish these.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM course_materials WHERE id = ANY (p_material_ids)
             AND NOT (uploaded_as_aide OR uploaded_as_rep)) THEN
    RETURN QUERY SELECT FALSE, 'Only an academic aide''s uploads can become class notes.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM course_materials WHERE id = ANY (p_material_ids) AND moderation_status <> 'visible') THEN
    RETURN QUERY SELECT FALSE, 'One of those uploads is hidden. Resolve its report first.'; RETURN;
  END IF;
  IF (SELECT count(DISTINCT (course_slug, department, course_code)) FROM course_materials WHERE id = ANY (p_material_ids)) <> 1 THEN
    RETURN QUERY SELECT FALSE, 'All uploads in one note must be for the same course.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM class_note_sources WHERE material_id = ANY (p_material_ids)) THEN
    RETURN QUERY SELECT FALSE, 'One of those uploads has already been reviewed.'; RETURN;
  END IF;

  SELECT * INTO v_first FROM course_materials WHERE id = p_material_ids[1];
  INSERT INTO class_notes (material_id, course_code, course_slug, department, title, body,
                           status, reviewed_by, reviewed_at, published_at)
  VALUES (v_first.id, v_first.course_code, v_first.course_slug, v_first.department, v_title, v_body,
          'published', auth.uid(), now(), now())
  RETURNING id INTO v_note;
  INSERT INTO class_note_sources (material_id, note_id, position)
    SELECT x.id, v_note, x.ord FROM unnest(p_material_ids) WITH ORDINALITY AS x(id, ord);

  RETURN QUERY SELECT TRUE, 'Published. Students on ' || v_first.course_code || ' can read it now.';
END $$;
REVOKE ALL ON FUNCTION public.admin_publish_class_note(UUID[], TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_publish_class_note(UUID[], TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_reject_class_note_candidate(p_material_id UUID)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_m    course_materials%ROWTYPE;
  v_note UUID;
BEGIN
  SELECT * INTO v_m FROM course_materials WHERE id = p_material_id FOR UPDATE;
  IF NOT FOUND OR NOT public.can_curate_class_notes(v_m.department, v_m.course_code) THEN
    RETURN QUERY SELECT FALSE, 'That upload is not in your review queue.'; RETURN;
  END IF;
  IF NOT (v_m.uploaded_as_aide OR v_m.uploaded_as_rep) THEN
    RETURN QUERY SELECT FALSE, 'Only an academic aide''s uploads are reviewed here.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM class_note_sources WHERE material_id = p_material_id) THEN
    RETURN QUERY SELECT FALSE, 'This upload has already been reviewed.'; RETURN;
  END IF;
  INSERT INTO class_notes (material_id, course_code, course_slug, department, title, body,
                           status, reviewed_by, reviewed_at)
  VALUES (v_m.id, v_m.course_code, v_m.course_slug, v_m.department,
          left(coalesce(nullif(btrim(v_m.display_name), ''), 'Rejected upload'), 200), 'Rejected',
          'rejected', auth.uid(), now())
  RETURNING id INTO v_note;
  INSERT INTO class_note_sources (material_id, note_id, position) VALUES (v_m.id, v_note, 1);
  RETURN QUERY SELECT TRUE, 'Rejected. You can send it back to the review queue from the list below.';
END $$;
REVOKE ALL ON FUNCTION public.admin_reject_class_note_candidate(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_reject_class_note_candidate(UUID) TO authenticated;

-- Same columns as before; an aide sees only the notes of their own courses.
CREATE OR REPLACE FUNCTION public.admin_class_notes_overview()
RETURNS TABLE (id UUID, course_code TEXT, title TEXT, body TEXT, status TEXT,
  published_at TIMESTAMPTZ, reviewed_at TIMESTAMPTZ, source_names TEXT)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT n.id, n.course_code, n.title, n.body, n.status, n.published_at, n.reviewed_at,
         (SELECT string_agg(m.display_name, ', ' ORDER BY s.position)
            FROM class_note_sources s JOIN course_materials m ON m.id = s.material_id
           WHERE s.note_id = n.id)
  FROM class_notes n
  WHERE public.can_curate_class_notes(n.department, n.course_code)
  ORDER BY n.reviewed_at DESC
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.admin_class_notes_overview() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_class_notes_overview() TO authenticated;

-- Who made the last decision on each note, for admins only: how an admin finds
-- an aide's work to check or undo it. A separate function because changing
-- admin_class_notes_overview's columns would mean dropping it.
CREATE OR REPLACE FUNCTION public.admin_class_note_reviewers()
RETURNS TABLE (id UUID, reviewer_name TEXT, reviewer_is_aide BOOLEAN)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT n.id, coalesce(p.full_name, 'Unknown'),
         NOT public.is_admin_user(n.reviewed_by) AND EXISTS (SELECT 1 FROM academic_aides a WHERE a.user_id = n.reviewed_by)
  FROM class_notes n
  LEFT JOIN profiles p ON p.id = n.reviewed_by
  WHERE public.is_admin() AND n.reviewed_by IS NOT NULL
  ORDER BY n.reviewed_at DESC
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.admin_class_note_reviewers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_class_note_reviewers() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_edit_class_note(p_id UUID, p_title TEXT, p_body TEXT)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_title TEXT := btrim(coalesce(p_title, ''));
  v_body  TEXT := btrim(coalesce(p_body, ''));
BEGIN
  IF NOT EXISTS (SELECT 1 FROM class_notes WHERE id = p_id
                 AND public.can_curate_class_notes(department, course_code)) THEN
    RETURN QUERY SELECT FALSE, 'Those notes are not in your courses.'; RETURN;
  END IF;
  IF char_length(v_title) NOT BETWEEN 1 AND 200 THEN
    RETURN QUERY SELECT FALSE, 'Give the notes a title of up to 200 characters.'; RETURN;
  END IF;
  IF char_length(v_body) NOT BETWEEN 1 AND 50000 THEN
    RETURN QUERY SELECT FALSE, 'The notes must be between 1 and 50,000 characters.'; RETURN;
  END IF;
  UPDATE class_notes SET title = v_title, body = v_body, reviewed_by = auth.uid(), reviewed_at = now()
    WHERE id = p_id AND status IN ('published', 'withdrawn');
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Only published or withdrawn notes can be edited.'; RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'Changes saved.';
END $$;
REVOKE ALL ON FUNCTION public.admin_edit_class_note(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_edit_class_note(UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_class_note_status(p_id UUID, p_status TEXT)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM class_notes WHERE id = p_id
                 AND public.can_curate_class_notes(department, course_code)) THEN
    RETURN QUERY SELECT FALSE, 'Those notes are not in your courses.'; RETURN;
  END IF;
  IF p_status = 'withdrawn' THEN
    UPDATE class_notes SET status = 'withdrawn', reviewed_by = auth.uid(), reviewed_at = now()
      WHERE id = p_id AND status = 'published';
    IF NOT FOUND THEN RETURN QUERY SELECT FALSE, 'Those notes are not published.'; RETURN; END IF;
    RETURN QUERY SELECT TRUE, 'Withdrawn. Students no longer see these notes.'; RETURN;
  ELSIF p_status = 'published' THEN
    PERFORM 1 FROM class_notes WHERE id = p_id AND status = 'withdrawn' FOR UPDATE;
    IF NOT FOUND THEN RETURN QUERY SELECT FALSE, 'Only withdrawn notes can be republished.'; RETURN; END IF;
    IF EXISTS (SELECT 1 FROM class_note_sources s JOIN course_materials m ON m.id = s.material_id
               WHERE s.note_id = p_id AND m.moderation_status <> 'visible') THEN
      RETURN QUERY SELECT FALSE, 'One of its uploads is hidden. Resolve its report first.'; RETURN;
    END IF;
    UPDATE class_notes SET status = 'published', published_at = now(), reviewed_by = auth.uid(), reviewed_at = now()
      WHERE id = p_id;
    RETURN QUERY SELECT TRUE, 'Republished. Students can read these notes again.'; RETURN;
  END IF;
  RETURN QUERY SELECT FALSE, 'Unknown status.';
END $$;
REVOKE ALL ON FUNCTION public.admin_set_class_note_status(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_class_note_status(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_reopen_class_note(p_id UUID)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM class_notes WHERE id = p_id
                 AND public.can_curate_class_notes(department, course_code)) THEN
    RETURN QUERY SELECT FALSE, 'Those notes are not in your courses.'; RETURN;
  END IF;
  DELETE FROM class_notes WHERE id = p_id AND status IN ('rejected', 'withdrawn');
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Only rejected or withdrawn notes can go back to the queue.'; RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'Back in the review queue.';
END $$;
REVOKE ALL ON FUNCTION public.admin_reopen_class_note(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_reopen_class_note(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
