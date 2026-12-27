-- Second security audit, December 2026. Safe to re-run; nothing is deleted.
-- Run in the Supabase SQL editor, after 20261222000000_security_hardening.sql.
--
-- 1. A file hidden after reports disappeared from the app, but its extracted
--    text could still be read straight from course_materials by any student.
--    The row rule now matches the page: visible files, your own, or an admin.
-- 2. A student who had checked in could keep reading the class's live code
--    straight from class_sessions and pass each new one on. A student now sees
--    a class they attended once its check-in window has ended.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'course_materials'
                   AND column_name = 'moderation_status') THEN
    RAISE EXCEPTION 'Run 20261103010000_material_reports.sql first. Nothing was changed.';
  END IF;
END $$;

DROP POLICY IF EXISTS "Authenticated read" ON public.course_materials;
DROP POLICY IF EXISTS "read visible or own materials" ON public.course_materials;
CREATE POLICY "read visible or own materials" ON public.course_materials
  FOR SELECT TO authenticated
  USING (moderation_status = 'visible' OR uploaded_by = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "students read attended sessions" ON public.class_sessions;
DROP POLICY IF EXISTS "students read ended attended sessions" ON public.class_sessions;
CREATE POLICY "students read ended attended sessions" ON public.class_sessions
  FOR SELECT TO authenticated
  USING (
    (status = 'closed' OR closes_at < now())
    AND EXISTS (SELECT 1 FROM public.attendance_records ar
                WHERE ar.session_id = class_sessions.id AND ar.student_id = auth.uid())
  );

COMMIT;

NOTIFY pgrst, 'reload schema';
