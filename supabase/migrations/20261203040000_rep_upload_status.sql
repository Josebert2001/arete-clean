-- --- What happened to my upload? Review status for a course rep ----------------
-- Run manually in the Supabase SQL editor, AFTER 20261203020000_class_notes_editing.sql.
-- Idempotent: safe to re-run.
--
-- A course rep's upload goes into the admin's class-notes queue, and until now
-- the rep heard nothing back: not whether it was published, not whether it was
-- unusable. This lists the caller's OWN rep uploads with that outcome, for the
-- "Your shared notes" list on /rep.
--
-- SCOPE: uploaded_by = auth.uid(), always. No reviewer identity is returned,
-- and nothing about anyone else's uploads. SECURITY DEFINER because
-- class_notes and class_note_sources have no grant for `authenticated`.
--
-- STATUS, in the order they are decided:
--   hidden         the upload was hidden after a report
--   no_text        no readable text was found, so it cannot become notes
--   waiting        in the admin's queue
--   published      part of a note students can read now
--   paused         part of a published note that is hidden because another of
--                  its uploads was reported
--   withdrawn      was published, an admin has taken it down for now
--   not_used       reviewed and not published

CREATE OR REPLACE FUNCTION public.my_rep_uploads()
RETURNS TABLE (material_id UUID, course_code TEXT, course_slug TEXT, display_name TEXT,
  uploaded_at TIMESTAMPTZ, status TEXT, note_title TEXT, reviewed_at TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT m.id, m.course_code, m.course_slug, m.display_name, m.uploaded_at,
         CASE
           WHEN m.moderation_status <> 'visible' THEN 'hidden'
           WHEN n.id IS NULL AND m.extracted_text IS NULL THEN 'no_text'
           WHEN n.id IS NULL THEN 'waiting'
           WHEN n.status = 'published' AND EXISTS (
                  SELECT 1 FROM class_notes_published p WHERE p.id = n.id) THEN 'published'
           WHEN n.status = 'published' THEN 'paused'
           WHEN n.status = 'withdrawn' THEN 'withdrawn'
           ELSE 'not_used'
         END,
         CASE WHEN n.status IN ('published', 'withdrawn') THEN n.title END,
         n.reviewed_at
  FROM course_materials m
  LEFT JOIN class_note_sources s ON s.material_id = m.id
  LEFT JOIN class_notes n ON n.id = s.note_id
  WHERE auth.uid() IS NOT NULL
    AND m.uploaded_by = auth.uid()
    AND m.uploaded_as_rep
  ORDER BY m.uploaded_at DESC
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.my_rep_uploads() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_rep_uploads() TO authenticated;

NOTIFY pgrst, 'reload schema';
