-- --- Class notes: merge several uploads into one note; edit, republish, reopen -
-- Run manually in the Supabase SQL editor, AFTER 20261203010000_class_notes.sql.
-- Idempotent: safe to re-run. Works whether or not class notes were already
-- published under the earlier migration (they are backfilled below).
-- Re-running it after 20261203050000 makes the review functions admin-only
-- again: re-run 20261203050000 after it.
--
-- Two flaws in the first version, both fixed here:
--   1. One lecture usually arrives as several photos, and each became its own
--      note. A note now has one or more SOURCES (class_note_sources), and the
--      admin can publish several uploads from the same course as one note.
--   2. A review was final: a mis-clicked Reject could not be undone, and a
--      typo in published notes could only be "fixed" by withdrawing them for
--      good. Published and withdrawn notes can now be edited, withdrawn notes
--      republished, and a rejected or withdrawn note sent back to the review
--      queue (which discards it and frees its uploads).
--
-- PRIVACY RULE, UNCHANGED: deleting ANY source upload (by the uploader, an
-- admin, or account deletion) deletes the whole note, because its text is
-- mixed into the note; hiding any source after a report hides the note.

-- ═══ 1. Sources ═════════════════════════════════════════════════════════════

-- Not for re-running: 20261203050000_academic_aides.sql replaced part of
-- this file, and running it again would bring the older, weaker version back.
DO $$ BEGIN
  IF to_regclass('public.academic_aides') IS NOT NULL THEN
    RAISE EXCEPTION 'This file was replaced by 20261203050000_academic_aides.sql. Nothing was changed.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.class_note_sources (
  material_id UUID    PRIMARY KEY REFERENCES public.course_materials(id) ON DELETE CASCADE,
  note_id     UUID    NOT NULL REFERENCES public.class_notes(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL CHECK (position >= 1)
);
CREATE INDEX IF NOT EXISTS class_note_sources_note_idx ON public.class_note_sources (note_id);
ALTER TABLE public.class_note_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.class_note_sources FROM anon, authenticated, PUBLIC;

-- Notes published under 20261203010000 had exactly one source.
INSERT INTO public.class_note_sources (material_id, note_id, position)
  SELECT material_id, id, 1 FROM public.class_notes WHERE material_id IS NOT NULL
  ON CONFLICT (material_id) DO NOTHING;

-- material_id now just records the first source; the sources table is the
-- record. It keeps its cascade, which is the same rule.
ALTER TABLE public.class_notes ALTER COLUMN material_id DROP NOT NULL;

-- When any source goes, the note goes. SECURITY DEFINER because the delete
-- that fires it is usually a student removing their own upload, and students
-- have no privilege on class_notes; without it their delete would fail.
CREATE OR REPLACE FUNCTION public.delete_note_with_source()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  DELETE FROM class_notes WHERE id = OLD.note_id;
  RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.delete_note_with_source() FROM PUBLIC;
DROP TRIGGER IF EXISTS delete_note_with_source ON public.class_note_sources;
CREATE TRIGGER delete_note_with_source AFTER DELETE ON public.class_note_sources
  FOR EACH ROW EXECUTE FUNCTION public.delete_note_with_source();

-- ═══ 2. What students see ════════════════════════════════════════════════════
-- Same columns as before. Published, with at least one source, and every
-- source still visible.
CREATE OR REPLACE VIEW public.class_notes_published AS
  SELECT n.id, n.course_code, n.course_slug, n.department, n.title, n.body, n.published_at
  FROM public.class_notes n
  WHERE n.status = 'published'
    AND EXISTS (SELECT 1 FROM public.class_note_sources s WHERE s.note_id = n.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.class_note_sources s
      JOIN public.course_materials m ON m.id = s.material_id
      WHERE s.note_id = n.id AND m.moderation_status <> 'visible');
REVOKE ALL ON public.class_notes_published FROM anon, PUBLIC;
GRANT SELECT ON public.class_notes_published TO authenticated;

-- ═══ 3. Admin functions ═════════════════════════════════════════════════════
-- Candidates: as before, but "already reviewed" now means "is a source".
CREATE OR REPLACE FUNCTION public.admin_class_note_candidates()
RETURNS TABLE (material_id UUID, course_code TEXT, course_slug TEXT, department TEXT,
  display_name TEXT, description TEXT, extracted_text TEXT, uploaded_at TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT m.id, m.course_code, m.course_slug, m.department, m.display_name,
         m.description, m.extracted_text, m.uploaded_at
  FROM course_materials m
  WHERE public.is_admin()
    AND m.uploaded_as_rep
    AND m.extracted_text IS NOT NULL
    AND m.moderation_status = 'visible'
    AND NOT EXISTS (SELECT 1 FROM class_note_sources s WHERE s.material_id = m.id)
  ORDER BY m.uploaded_at
  LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.admin_class_note_candidates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_class_note_candidates() TO authenticated;

-- The single-upload review from 20261203010000 wrote no source row, so it is
-- replaced rather than kept beside the new functions. So are the two list and
-- withdraw functions, which admin_class_notes_overview and
-- admin_set_class_note_status cover.
DROP FUNCTION IF EXISTS public.admin_review_class_note(UUID, TEXT, TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.admin_list_class_notes();
DROP FUNCTION IF EXISTS public.admin_withdraw_class_note(UUID);

-- Publish one note from one or more uploads of the same course, in the order
-- given. Course fields come from the uploads, never the caller.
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
  IF NOT public.is_admin() THEN RETURN QUERY SELECT FALSE, 'Admins only.'; RETURN; END IF;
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

  -- Lock in a fixed order so two admins working on overlapping uploads queue
  -- instead of deadlocking.
  PERFORM 1 FROM course_materials WHERE id = ANY (p_material_ids) ORDER BY id FOR UPDATE;
  IF (SELECT count(*) FROM course_materials WHERE id = ANY (p_material_ids)) <> v_count THEN
    RETURN QUERY SELECT FALSE, 'One of those uploads no longer exists.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM course_materials WHERE id = ANY (p_material_ids) AND NOT uploaded_as_rep) THEN
    RETURN QUERY SELECT FALSE, 'Only a course rep''s uploads can become class notes.'; RETURN;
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

-- Reject one upload. It is recorded so it is not offered again, and can be
-- sent back to the queue with admin_reopen_class_note.
CREATE OR REPLACE FUNCTION public.admin_reject_class_note_candidate(p_material_id UUID)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_m    course_materials%ROWTYPE;
  v_note UUID;
BEGIN
  IF NOT public.is_admin() THEN RETURN QUERY SELECT FALSE, 'Admins only.'; RETURN; END IF;
  SELECT * INTO v_m FROM course_materials WHERE id = p_material_id FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT FALSE, 'That upload no longer exists.'; RETURN; END IF;
  IF NOT v_m.uploaded_as_rep THEN
    RETURN QUERY SELECT FALSE, 'Only a course rep''s uploads are reviewed here.'; RETURN;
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

-- Every reviewed note, newest decision first, with its sources' names.
CREATE OR REPLACE FUNCTION public.admin_class_notes_overview()
RETURNS TABLE (id UUID, course_code TEXT, title TEXT, body TEXT, status TEXT,
  published_at TIMESTAMPTZ, reviewed_at TIMESTAMPTZ, source_names TEXT)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT n.id, n.course_code, n.title, n.body, n.status, n.published_at, n.reviewed_at,
         (SELECT string_agg(m.display_name, ', ' ORDER BY s.position)
            FROM class_note_sources s JOIN course_materials m ON m.id = s.material_id
           WHERE s.note_id = n.id)
  FROM class_notes n
  WHERE public.is_admin()
  ORDER BY n.reviewed_at DESC
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.admin_class_notes_overview() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_class_notes_overview() TO authenticated;

-- Correct a published or withdrawn note in place.
CREATE OR REPLACE FUNCTION public.admin_edit_class_note(p_id UUID, p_title TEXT, p_body TEXT)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_title TEXT := btrim(coalesce(p_title, ''));
  v_body  TEXT := btrim(coalesce(p_body, ''));
BEGIN
  IF NOT public.is_admin() THEN RETURN QUERY SELECT FALSE, 'Admins only.'; RETURN; END IF;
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

-- Withdraw a published note, or republish a withdrawn one. A rejected note has
-- no real text; it goes back through the queue instead.
CREATE OR REPLACE FUNCTION public.admin_set_class_note_status(p_id UUID, p_status TEXT)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN RETURN QUERY SELECT FALSE, 'Admins only.'; RETURN; END IF;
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

-- Undo a rejection or a withdrawal: discard the note and return its uploads to
-- the review queue. A published note must be withdrawn first.
CREATE OR REPLACE FUNCTION public.admin_reopen_class_note(p_id UUID)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN RETURN QUERY SELECT FALSE, 'Admins only.'; RETURN; END IF;
  DELETE FROM class_notes WHERE id = p_id AND status IN ('rejected', 'withdrawn');
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Only rejected or withdrawn notes can go back to the queue.'; RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'Back in the review queue.';
END $$;
REVOKE ALL ON FUNCTION public.admin_reopen_class_note(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_reopen_class_note(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
