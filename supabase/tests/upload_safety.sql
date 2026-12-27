-- Disposable migrated database only. Uses the Supabase auth and storage schemas.
-- Needs 20261222060000_upload_safety.sql.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL request.jwt.claims = '{"aal":"aal2"}'; -- is_admin() needs the second step
-- 31 = uploader, 32-35 = long-standing students, 36-38 = new accounts, 39 = admin
INSERT INTO auth.users(id, created_at, email_confirmed_at)
  SELECT ('00000000-0000-4000-8000-0000000000' || n)::uuid,
         now() - CASE WHEN n BETWEEN 36 AND 38 THEN interval '1 hour' ELSE interval '60 days' END, now()
  FROM generate_series(31, 39) n;
INSERT INTO public.profiles(id, full_name, level) SELECT id, 'Student', '100L' FROM auth.users
  WHERE id::text LIKE '00000000-0000-4000-8000-00000000003%';
INSERT INTO public.user_roles(user_id, role) VALUES ('00000000-0000-4000-8000-000000000039', 'admin');
INSERT INTO public.course_materials(id, course_code, course_slug, department, display_name, file_path, uploaded_by, extracted_text)
  SELECT ('10000000-0000-4000-8000-0000000000' || n)::uuid, 'GST 111', 'gst-111', 'general', 'File ' || n,
         'gst-111/' || n || '.pdf', '00000000-0000-4000-8000-000000000031', 'text'
  FROM generate_series(10, 30) n;

CREATE FUNCTION pg_temp.be(n int) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000' || n, true) $$;
CREATE FUNCTION pg_temp.report(who int, file int, why text) RETURNS text LANGUAGE plpgsql AS $$
  BEGIN PERFORM pg_temp.be(who);
  RETURN (SELECT message FROM public.report_material(('10000000-0000-4000-8000-0000000000' || file)::uuid, why)); END $$;
CREATE FUNCTION pg_temp.state(file int) RETURNS text LANGUAGE sql SECURITY DEFINER AS
  $$ SELECT moderation_status || '/' || tutor_paused FROM public.course_materials WHERE id = ('10000000-0000-4000-8000-0000000000' || file)::uuid $$;

SET LOCAL ROLE authenticated;

DO $$ DECLARE m uuid := '10000000-0000-4000-8000-000000000010'; BEGIN
  -- Three new accounts change nothing.
  PERFORM pg_temp.report(36, 10, 'offensive'), pg_temp.report(37, 10, 'offensive'), pg_temp.report(38, 10, 'offensive');
  ASSERT pg_temp.state(10) = 'visible/false', 'New accounts hid a file';
  -- Two long-standing students pause it for the tutor; the third hides it.
  PERFORM pg_temp.report(32, 10, 'personal_info'), pg_temp.report(33, 10, 'offensive');
  ASSERT pg_temp.state(10) = 'visible/true', 'Two reports did not pause the tutor';
  ASSERT pg_temp.report(34, 10, 'other') LIKE '%hidden%', 'Reporter not told';
  ASSERT pg_temp.state(10) = 'hidden/true', 'Three reports did not hide';
  ASSERT NOT EXISTS (SELECT 1 FROM public.course_materials_visible WHERE id = m), 'Hidden file listed';
  ASSERT pg_temp.report(35, 10, 'other') LIKE '%no longer available%', 'Hidden file still reportable';
  -- "Wrong" pauses the tutor but never hides.
  PERFORM pg_temp.report(32, 11, 'wrong'), pg_temp.report(33, 11, 'wrong'), pg_temp.report(34, 11, 'wrong'), pg_temp.report(35, 11, 'wrong');
  ASSERT pg_temp.state(11) = 'visible/true', 'Wrong-information reports: ' || pg_temp.state(11);
  -- The admin restores file 10; the remaining student cannot hide it again.
  PERFORM pg_temp.be(39);
  ASSERT (SELECT ok FROM public.moderate_material(m, 'restore')), 'Restore failed';
  ASSERT pg_temp.state(10) = 'visible/false', 'Restore did not unpause';
  PERFORM pg_temp.report(35, 10, 'offensive');
  ASSERT pg_temp.state(10) = 'visible/false', 'Reviewed file changed by a report';
  -- Not an admin.
  PERFORM pg_temp.be(32);
  ASSERT NOT (SELECT ok FROM public.moderate_material(m, 'hide')), 'Student moderated a file';
END $$;

-- A student whose reports were turned down three times no longer counts.
RESET ROLE;
INSERT INTO public.material_reports(material_id, reporter, reason, resolved_at, resolution)
  SELECT ('10000000-0000-4000-8000-0000000000' || n)::uuid, '00000000-0000-4000-8000-000000000032', 'other', now(), 'dismiss'
  FROM generate_series(12, 14) n;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  PERFORM pg_temp.report(32, 15, 'other'), pg_temp.report(33, 15, 'other');
  ASSERT pg_temp.state(15) = 'visible/false', 'A turned-down reporter still counted';
  -- Ten a day. 33 has reported files 10, 11 and 15.
  PERFORM pg_temp.report(33, n, 'spam') FROM generate_series(16, 22) n;
  ASSERT pg_temp.report(33, 23, 'spam') LIKE '%10 files today%', 'No daily limit';
END $$;

-- No direct writes, no reading of who counts, no hidden trigger call.
DO $$ BEGIN
  PERFORM pg_temp.be(35);
  BEGIN
    INSERT INTO public.material_reports(material_id, reason) VALUES ('10000000-0000-4000-8000-000000000025', 'other');
    RAISE EXCEPTION 'Direct report insert allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.report_counts('00000000-0000-4000-8000-000000000032');
    RAISE EXCEPTION 'report_counts callable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.course_materials SET tutor_paused = false;
    RAISE EXCEPTION 'Student changed a material';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- Storage: only checked types, and never over a registered path.
DO $$ DECLARE bad text; me uuid := '00000000-0000-4000-8000-000000000031'; BEGIN
  PERFORM pg_temp.be(31);
  INSERT INTO storage.objects(bucket_id, name, owner) VALUES ('course-materials', 'gst-111/new-file.docx', me);
  FOREACH bad IN ARRAY ARRAY['gst-111/10.pdf', 'gst-111/a.zip', 'gst-111/a.doc', 'gst-111/a.html', 'a.pdf'] LOOP
    BEGIN
      INSERT INTO storage.objects(bucket_id, name, owner) VALUES ('course-materials', bad, me);
      RAISE EXCEPTION 'Stored %', bad;
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;
END $$;
RESET ROLE;
DO $$ BEGIN
  ASSERT (SELECT file_size_limit = 20971520 AND NOT 'text/html' = ANY (allowed_mime_types)
          FROM storage.buckets WHERE id = 'course-materials'), 'Bucket limits missing';
END $$;
ROLLBACK;
