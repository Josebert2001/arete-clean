-- --- Class notes: a course rep's upload, reviewed by an admin, published ------
-- Run manually in the Supabase SQL editor. Idempotent: safe to re-run.
-- Re-running it after the later class-notes files leaves students' view alone
-- (see below) but puts back this file's admin-only review functions: re-run
-- 20261203020000 and then 20261203050000 after it.
-- Requires 20261203000000_material_rep_badge.sql (uploaded_as_rep),
-- 20261103010000_material_reports.sql (moderation_status) and
-- 20260924000000_attendance_admin.sql (is_admin()).
--
-- THE FLOW
--   1. A course rep uploads a photo, scan or document. api/extract.js reads its
--      text (OCR for photos and scans) and stamps uploaded_as_rep.
--   2. It appears on /admin as a candidate (admin_class_note_candidates). The
--      admin corrects the OCR text, gives it a title, and publishes or rejects
--      it (admin_review_class_note). Nothing is published without that step.
--   3. Students read published notes through class_notes_published on the
--      course page, labelled as class notes — never mixed into the lecturer's
--      transcribed notes in src/data/lectureNotes/, which stay code.
--
-- WHY A TABLE AND NOT src/data/lectureNotes/: those notes are compiled into the
-- app, so publishing into them would need a code change and a deploy per note.
--
-- TIED TO THE SOURCE UPLOAD: material_id cascades. Deleting the upload — the
-- rep removing it, an admin deleting it, or account deletion — removes the
-- published note, matching the privacy policy's promise that a deleted
-- account's uploads are removed. Hiding the upload after a report hides the
-- note too, through the view's join.
--
-- WRITES: only through the admin functions below. `authenticated` gets no
-- table grant at all; students read the view.

-- Not for re-running: 20261203050000_academic_aides.sql replaced part of
-- this file, and running it again would bring the older, weaker version back.
DO $$ BEGIN
  IF to_regclass('public.academic_aides') IS NOT NULL THEN
    RAISE EXCEPTION 'This file was replaced by 20261203050000_academic_aides.sql. Nothing was changed.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.class_notes (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id  UUID        NOT NULL UNIQUE REFERENCES public.course_materials(id) ON DELETE CASCADE,
  course_code  TEXT        NOT NULL,
  course_slug  TEXT        NOT NULL,
  department   TEXT        NOT NULL,
  title        TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  body         TEXT        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 50000),
  status       TEXT        NOT NULL CHECK (status IN ('published', 'rejected', 'withdrawn')),
  reviewed_by  UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS class_notes_course_idx ON public.class_notes (course_slug, department) WHERE status = 'published';

ALTER TABLE public.class_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.class_notes FROM anon, authenticated, PUBLIC;

-- Owner-executed, like course_materials_visible: it bypasses the table's RLS,
-- so the publish and moderation filters live here.
-- 20261203020000 replaces this view with one that hides a note when ANY of its
-- source uploads is hidden. Re-running this file after that one must not put
-- this one-source check back: a merged note would stay visible after a later
-- photo in it was hidden. So the view is only created here before the sources
-- table exists.
DO $$
BEGIN
  IF to_regclass('public.class_note_sources') IS NULL THEN
    EXECUTE $view$
CREATE OR REPLACE VIEW public.class_notes_published AS
  SELECT n.id, n.course_code, n.course_slug, n.department, n.title, n.body, n.published_at
  FROM public.class_notes n
  JOIN public.course_materials m ON m.id = n.material_id
  WHERE n.status = 'published' AND m.moderation_status = 'visible'
    $view$;
  END IF;
END $$;
REVOKE ALL ON public.class_notes_published FROM anon, PUBLIC;
GRANT SELECT ON public.class_notes_published TO authenticated;

-- Rep uploads with readable text that nobody has reviewed yet. Hidden uploads
-- are left out: a reported file is dealt with under "Reported materials" first.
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
    AND NOT EXISTS (SELECT 1 FROM class_notes n WHERE n.material_id = m.id)
  ORDER BY m.uploaded_at
  LIMIT 50;
$$;
REVOKE ALL ON FUNCTION public.admin_class_note_candidates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_class_note_candidates() TO authenticated;

-- Publish (p_publish = TRUE) or reject a candidate. Course fields are copied
-- from the upload, never taken from the caller. One decision per upload.
CREATE OR REPLACE FUNCTION public.admin_review_class_note(
  p_material_id UUID, p_title TEXT, p_body TEXT, p_publish BOOLEAN
)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_m     course_materials%ROWTYPE;
  v_title TEXT := btrim(coalesce(p_title, ''));
  v_body  TEXT := btrim(coalesce(p_body, ''));
BEGIN
  IF NOT public.is_admin() THEN RETURN QUERY SELECT FALSE, 'Admins only.'; RETURN; END IF;
  IF p_publish IS NULL THEN RETURN QUERY SELECT FALSE, 'Choose publish or reject.'; RETURN; END IF;

  SELECT * INTO v_m FROM course_materials WHERE id = p_material_id FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT FALSE, 'That upload no longer exists.'; RETURN; END IF;
  IF NOT v_m.uploaded_as_rep THEN
    RETURN QUERY SELECT FALSE, 'Only a course rep''s upload can become class notes.'; RETURN;
  END IF;
  IF p_publish AND v_m.moderation_status <> 'visible' THEN
    RETURN QUERY SELECT FALSE, 'This upload is hidden. Resolve its report first.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM class_notes WHERE material_id = p_material_id) THEN
    RETURN QUERY SELECT FALSE, 'This upload has already been reviewed.'; RETURN;
  END IF;

  IF p_publish THEN
    IF char_length(v_title) NOT BETWEEN 1 AND 200 THEN
      RETURN QUERY SELECT FALSE, 'Give the notes a title of up to 200 characters.'; RETURN;
    END IF;
    IF char_length(v_body) NOT BETWEEN 1 AND 50000 THEN
      RETURN QUERY SELECT FALSE, 'The notes must be between 1 and 50,000 characters.'; RETURN;
    END IF;
  ELSE
    -- A rejection keeps only what is needed to stop it being offered again.
    v_title := left(coalesce(nullif(v_title, ''), v_m.display_name, 'Rejected'), 200);
    v_body  := 'Rejected';
  END IF;

  INSERT INTO class_notes (material_id, course_code, course_slug, department, title, body,
                           status, reviewed_by, reviewed_at, published_at)
  VALUES (v_m.id, v_m.course_code, v_m.course_slug, v_m.department, v_title, v_body,
          CASE WHEN p_publish THEN 'published' ELSE 'rejected' END,
          auth.uid(), now(), CASE WHEN p_publish THEN now() END);

  RETURN QUERY SELECT TRUE, CASE WHEN p_publish
    THEN 'Published. Students on ' || v_m.course_code || ' can read it now.'
    ELSE 'Rejected. It will not be offered again.' END;
END $$;
REVOKE ALL ON FUNCTION public.admin_review_class_note(UUID, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_review_class_note(UUID, TEXT, TEXT, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_class_notes()
RETURNS TABLE (id UUID, course_code TEXT, title TEXT, published_at TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT n.id, n.course_code, n.title, n.published_at
  FROM class_notes n
  WHERE public.is_admin() AND n.status = 'published'
  ORDER BY n.published_at DESC
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.admin_list_class_notes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_class_notes() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_withdraw_class_note(p_id UUID)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN RETURN QUERY SELECT FALSE, 'Admins only.'; RETURN; END IF;
  UPDATE class_notes SET status = 'withdrawn', reviewed_by = auth.uid(), reviewed_at = now()
    WHERE id = p_id AND status = 'published';
  IF NOT FOUND THEN RETURN QUERY SELECT FALSE, 'Those notes are not published.'; RETURN; END IF;
  RETURN QUERY SELECT TRUE, 'Withdrawn. Students no longer see these notes.';
END $$;
REVOKE ALL ON FUNCTION public.admin_withdraw_class_note(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_withdraw_class_note(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
