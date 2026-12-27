-- Safer student uploads and fairer reporting. Run manually in the Supabase SQL
-- editor, AFTER 20261203050000_academic_aides.sql. Idempotent: safe to re-run.
-- Nothing is deleted, and files already shared stay as they are. Works with the
-- app before or after its matching release.
--
-- 1. REPORTS. Three reports still hide a file at once, but only three that
--    count: from accounts at least a week old with a confirmed email and a
--    profile, whose own reports admins have not repeatedly turned down, and
--    only for something harmful (offensive, personal information, or harmful /
--    other). "Wrong", "copyright" and "spam" go to the admin list and hide
--    nothing. Once an admin has looked at a file and left it up, reports can
--    no longer hide it: the file cannot change afterwards (see 3).
-- 2. THE AI TUTOR. Two reports that count, for any reason, stop the tutor
--    reading a file (tutor_paused) until an admin has looked at it.
-- 3. STORAGE. The bucket itself now accepts only the file types the app checks,
--    up to 20 MB, and a path that is already registered cannot be uploaded to
--    again, so the file students open is the file that was checked.
-- 4. Reports are written only through report_material().
--
-- 20261103010000 and 20261103020000 must not be run again after this file:
-- they would undo parts of it.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'course_materials'
                   AND column_name = 'uploaded_as_aide')
     OR to_regclass('public.material_reports') IS NULL THEN
    RAISE EXCEPTION 'Run 20261203050000_academic_aides.sql (and the files before it) first. Nothing was changed.';
  END IF;
END $$;

-- ═══ 1 and 2. Reports ═══════════════════════════════════════════════════════
ALTER TABLE public.course_materials
  ADD COLUMN IF NOT EXISTS tutor_paused boolean NOT NULL DEFAULT false;

CREATE OR REPLACE VIEW public.course_materials_visible AS
  SELECT id, course_code, course_slug, department, display_name,
         file_path, file_size, file_type, description, extracted_text, uploaded_at,
         (uploaded_by = auth.uid()) AS uploaded_by_me,
         uploaded_as_rep,
         uploaded_as_aide,
         tutor_paused
  FROM public.course_materials
  WHERE moderation_status = 'visible';
REVOKE ALL ON public.course_materials_visible FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.course_materials_visible TO authenticated;

-- Internal: called only by the trigger below. Not granted to anyone, because
-- it would tell a student whose reports are ignored.
CREATE OR REPLACE FUNCTION public.report_counts(p_reporter uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
      SELECT 1 FROM auth.users u JOIN profiles p ON p.id = u.id
      WHERE u.id = p_reporter
        AND u.created_at < now() - interval '7 days'
        AND u.email_confirmed_at IS NOT NULL)
    AND (SELECT count(*) FROM material_reports r
         WHERE r.reporter = p_reporter
           AND r.resolution IN ('restore', 'dismiss')
           AND r.resolved_at > now() - interval '180 days') < 3;
$$;
REVOKE ALL ON FUNCTION public.report_counts(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.hide_material_after_report()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
  v_harmful integer;
  v_any integer;
BEGIN
  -- Serialise simultaneous reports, so the third always sees the first two.
  PERFORM 1 FROM course_materials WHERE id = NEW.material_id FOR UPDATE;
  SELECT count(*) FILTER (WHERE r.reason IN ('offensive', 'personal_info', 'other')), count(*)
    INTO v_harmful, v_any
    FROM material_reports r
    WHERE r.material_id = NEW.material_id AND r.resolved_at IS NULL
      AND public.report_counts(r.reporter);
  -- moderated_at is set only by an admin's decision.
  UPDATE course_materials SET
      moderation_status = CASE WHEN v_harmful >= 3 THEN 'hidden' ELSE moderation_status END,
      tutor_paused = tutor_paused OR v_any >= 2
    WHERE id = NEW.material_id AND moderated_at IS NULL
      AND (v_harmful >= 3 OR v_any >= 2);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.hide_material_after_report() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS hide_material_after_report ON public.material_reports;
CREATE TRIGGER hide_material_after_report AFTER INSERT ON public.material_reports
  FOR EACH ROW EXECUTE FUNCTION public.hide_material_after_report();

CREATE OR REPLACE FUNCTION public.report_material(p_material_id uuid, p_reason text, p_details text DEFAULT NULL)
RETURNS TABLE (ok boolean, message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_status text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN QUERY SELECT false, 'Sign in to report a file.'; RETURN; END IF;
  IF p_reason IS NULL OR p_reason NOT IN ('wrong', 'offensive', 'copyright', 'personal_info', 'spam', 'other')
     OR char_length(coalesce(p_details, '')) > 500 THEN
    RETURN QUERY SELECT false, 'Choose a valid reason and keep details under 500 characters.'; RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM course_materials WHERE id = p_material_id AND moderation_status = 'visible') THEN
    RETURN QUERY SELECT false, 'This file is no longer available.'; RETURN;
  END IF;
  -- One report at a time per student, so the daily limit cannot be raced.
  PERFORM pg_advisory_xact_lock(hashtextextended('report_material:' || auth.uid()::text, 0));
  IF (SELECT count(*) FROM material_reports r
      WHERE r.reporter = auth.uid() AND r.created_at > now() - interval '1 day') >= 10 THEN
    RETURN QUERY SELECT false, 'You have reported 10 files today. Please try again tomorrow.'; RETURN;
  END IF;
  INSERT INTO material_reports (material_id, reporter, reason, details)
    VALUES (p_material_id, auth.uid(), p_reason, nullif(trim(p_details), ''))
    ON CONFLICT (material_id, reporter) DO NOTHING;
  SELECT moderation_status INTO v_status FROM course_materials WHERE id = p_material_id;
  RETURN QUERY SELECT true, CASE WHEN v_status = 'hidden'
    THEN 'Report received. This file is hidden pending admin review.'
    ELSE 'Report received. An admin can review this file.' END;
END $$;
REVOKE ALL ON FUNCTION public.report_material(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_material(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.moderate_material(p_material_id uuid, p_action text, p_note text DEFAULT NULL)
RETURNS TABLE (ok boolean, message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_admin() THEN RETURN QUERY SELECT false, 'Admins only.'; RETURN; END IF;
  IF p_action IS NULL OR p_action NOT IN ('hide', 'restore', 'dismiss') THEN
    RETURN QUERY SELECT false, 'Unknown moderation action.'; RETURN;
  END IF;
  UPDATE course_materials SET moderation_status = CASE WHEN p_action = 'hide' THEN 'hidden' ELSE 'visible' END,
    tutor_paused = (p_action = 'hide'),
    moderated_by = auth.uid(), moderated_at = now(), moderation_note = left(p_note, 500)
    WHERE id = p_material_id;
  IF NOT FOUND THEN RETURN QUERY SELECT false, 'File no longer exists.'; RETURN; END IF;
  UPDATE material_reports SET resolved_at = now(), resolved_by = auth.uid(), resolution = p_action
    WHERE material_id = p_material_id AND resolved_at IS NULL;
  RETURN QUERY SELECT true, 'Material review saved.';
END $$;
REVOKE ALL ON FUNCTION public.moderate_material(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_material(uuid, text, text) TO authenticated;

-- ═══ 4. No direct writes ════════════════════════════════════════════════════
DROP POLICY IF EXISTS "reporter inserts own report" ON public.material_reports;
DROP POLICY IF EXISTS "admin updates material reports" ON public.material_reports;
REVOKE ALL ON public.material_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.material_reports TO authenticated;

-- ═══ 3. Storage ═════════════════════════════════════════════════════════════
UPDATE storage.buckets SET
  file_size_limit = 20971520,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain', 'image/png', 'image/jpeg', 'image/jpg', 'image/gif',
    'application/octet-stream']
WHERE id = 'course-materials';

-- SECURITY DEFINER so it also sees files hidden from the caller.
CREATE OR REPLACE FUNCTION public.material_path_unused(p_path text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp AS $$
  SELECT auth.uid() IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM course_materials WHERE file_path = p_path);
$$;
REVOKE ALL ON FUNCTION public.material_path_unused(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.material_path_unused(text) TO authenticated;

DROP POLICY IF EXISTS "Authenticated upload to course-materials" ON storage.objects;
CREATE POLICY "Authenticated upload to course-materials"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'course-materials'
    AND owner = auth.uid()
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] ~ '^[a-z0-9-]{3,40}$'
    AND name ~ '\.(pdf|docx|pptx|xlsx|txt|png|jpg|jpeg|gif)$'
    AND public.material_upload_allowed()
    AND public.material_path_unused(name)
  );

COMMIT;

NOTIFY pgrst, 'reload schema';

-- The result below is read-only. All three lines should say OK.
SELECT 'Throwaway accounts cannot hide a file' AS "Check",
  CASE WHEN to_regprocedure('public.report_counts(uuid)') IS NOT NULL
    AND NOT has_table_privilege('authenticated', 'public.material_reports', 'INSERT')
  THEN 'OK' ELSE 'NOT FIXED' END AS "Result"
UNION ALL
SELECT 'Storage accepts only checked file types',
  CASE WHEN EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'course-materials'
    AND file_size_limit = 20971520 AND 'application/pdf' = ANY (allowed_mime_types))
  THEN 'OK' ELSE 'NOT FIXED' END
UNION ALL
SELECT 'A checked file cannot be swapped',
  CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Authenticated upload to course-materials' AND with_check LIKE '%material_path_unused%')
    AND (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
      AND permissive = 'PERMISSIVE' AND cmd IN ('INSERT', 'ALL')
      AND coalesce(with_check, qual) LIKE '%course-materials%') = 1
  THEN 'OK' ELSE 'NOT FIXED' END;
