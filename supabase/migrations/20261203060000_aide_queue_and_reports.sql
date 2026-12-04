-- --- Academic aides: what is waiting, and what students reported -----------
-- Run manually in the Supabase SQL editor, AFTER 20261203050000_academic_aides.sql
-- (can_curate_class_notes) and 20261103010000_material_reports.sql.
-- Idempotent: safe to re-run.
--
-- 1. class_notes_queue_summary(): two numbers for the caller's courses — uploads
--    waiting to become class notes, and files with open reports. The navbar
--    shows them to an aide, so it must be cheap: no text, no rows.
-- 2. class_material_reports(): open reports on files in the caller's courses,
--    with the class note each file feeds (if any), so an aide can fix or
--    withdraw that note straight away.
--
-- WHAT AN AIDE DOES NOT GET: who reported, the reporter's free-text details
-- (they may name people), and any way to hide, restore, dismiss or delete a
-- file. Those stay with admins (moderate_material, admin_material_reports).
-- An admin calling either function gets every course, like the review queue.

CREATE OR REPLACE FUNCTION public.class_notes_queue_summary()
RETURNS TABLE (waiting INTEGER, reported INTEGER)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT
    (SELECT count(*)::INTEGER FROM course_materials m
      WHERE (m.uploaded_as_aide OR m.uploaded_as_rep)
        AND m.extracted_text IS NOT NULL
        AND m.moderation_status = 'visible'
        AND NOT EXISTS (SELECT 1 FROM class_note_sources s WHERE s.material_id = m.id)
        AND public.can_curate_class_notes(m.department, m.course_code)),
    (SELECT count(DISTINCT m.id)::INTEGER FROM course_materials m
      JOIN material_reports r ON r.material_id = m.id AND r.resolved_at IS NULL
      WHERE public.can_curate_class_notes(m.department, m.course_code));
$$;
REVOKE ALL ON FUNCTION public.class_notes_queue_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.class_notes_queue_summary() TO authenticated;

CREATE OR REPLACE FUNCTION public.class_material_reports()
RETURNS TABLE (material_id UUID, course_code TEXT, display_name TEXT, moderation_status TEXT,
  report_count INTEGER, reasons TEXT, note_id UUID)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT m.id, m.course_code, m.display_name, m.moderation_status,
         count(r.id)::INTEGER, string_agg(DISTINCT r.reason, ', ' ORDER BY r.reason),
         (SELECT s.note_id FROM class_note_sources s WHERE s.material_id = m.id)
  FROM course_materials m
  JOIN material_reports r ON r.material_id = m.id AND r.resolved_at IS NULL
  WHERE public.can_curate_class_notes(m.department, m.course_code)
  GROUP BY m.id
  ORDER BY max(r.created_at) DESC
  LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.class_material_reports() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.class_material_reports() TO authenticated;

NOTIFY pgrst, 'reload schema';
