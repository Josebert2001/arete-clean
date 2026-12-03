-- --- Course-rep badge on shared materials ------------------------------------
-- Run manually in the Supabase SQL editor. Idempotent: safe to re-run.
-- Requires 20261103010000_material_reports.sql (the view's moderation filter)
-- and 20261102020000_rep_terms.sql (is_rep_for() with academic sessions).
--
-- A material uploaded by the current course rep for the uploader's own
-- department and the course's level is stamped uploaded_as_rep = TRUE. The
-- course page lists those first with a badge, and the AI tutor reads them
-- before other uploads.
--
-- WHO SETS IT: only api/extract.js, on the service-role client, after asking
-- is_rep_for() on the uploader's own token. `authenticated` has no INSERT or
-- UPDATE on course_materials (20260827030000_materials_lock_writes.sql), so a
-- student cannot stamp their own upload. The column is a record of who shared
-- the file at the time: it stays TRUE after the rep's term ends, the same way
-- an upload date does not change. An admin can still hide or remove the file.
--
-- ORDER: apply this before or after deploying the frontend — both work. The app
-- retries without the column while it is missing, so nothing breaks; the badge
-- just does not appear until this has run.

ALTER TABLE public.course_materials
  ADD COLUMN IF NOT EXISTS uploaded_as_rep BOOLEAN NOT NULL DEFAULT FALSE;

-- Column-level read grant, matching the rest of the readable columns.
GRANT SELECT (uploaded_as_rep) ON public.course_materials TO authenticated;

-- CREATE OR REPLACE VIEW may only append columns, so the new one goes last.
-- Everything above it is unchanged from 20261103010000_material_reports.sql,
-- including the moderation filter that keeps hidden files out.
CREATE OR REPLACE VIEW public.course_materials_visible AS
  SELECT id, course_code, course_slug, department, display_name,
         file_path, file_size, file_type, description, extracted_text, uploaded_at,
         (uploaded_by = auth.uid()) AS uploaded_by_me,
         uploaded_as_rep
  FROM public.course_materials
  WHERE moderation_status = 'visible';
REVOKE ALL ON public.course_materials_visible FROM anon, PUBLIC;
GRANT SELECT ON public.course_materials_visible TO authenticated;

NOTIFY pgrst, 'reload schema';
