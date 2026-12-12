-- Baseline: the three tables every later migration assumes.
--
-- profiles, user_progress and course_materials (plus the course-materials
-- bucket) were first created by setup-supabase.mjs, not by a migration, so a
-- database built from supabase/migrations alone failed on the second file
-- (20260728000000_departments: relation "profiles" does not exist). This file
-- recreates exactly what that script made, as it stood before any migration ran.
--
-- On a database that already has these tables it does NOTHING. Every policy,
-- RLS switch and the bucket is created only in the same step that creates its
-- table or bucket, never on its own. That matters: later migrations drop or
-- replace several of them (materials_lock_writes drops "Authenticated insert",
-- storage_hardening replaces the upload policy, materials_private_bucket makes
-- the bucket private). Recreating them on a live database would undo those
-- fixes, so re-running this file there must not touch them.
--
-- Apply manually like the others; safe to run on production (a no-op there).

DO $$
BEGIN
  IF to_regclass('public.profiles') IS NULL THEN
    CREATE TABLE IF NOT EXISTS public.profiles (
      id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      full_name   TEXT        NOT NULL,
      reg_number  TEXT        NOT NULL,
      level       TEXT        NOT NULL CHECK (level IN ('100L','200L','300L','400L')),
      created_at  TIMESTAMPTZ DEFAULT NOW(),
      updated_at  TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT profiles_reg_number_valid
        CHECK (reg_number ~ '[A-Za-z]' AND reg_number ~ '[0-9]' AND char_length(reg_number) >= 4)
    );
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Users manage own profile" ON public.profiles
      FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
  END IF;

  IF to_regclass('public.user_progress') IS NULL THEN
    CREATE TABLE IF NOT EXISTS public.user_progress (
      user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      storage_key TEXT        NOT NULL,
      progress    JSONB       NOT NULL DEFAULT '{}',
      updated_at  TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (user_id, storage_key)
    );
    ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Users manage own progress" ON public.user_progress
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF to_regclass('public.course_materials') IS NULL THEN
    CREATE TABLE IF NOT EXISTS public.course_materials (
      id             UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
      course_code    TEXT        NOT NULL,
      course_slug    TEXT        NOT NULL,
      display_name   TEXT        NOT NULL,
      file_path      TEXT        NOT NULL,
      file_size      BIGINT,
      file_type      TEXT,
      description    TEXT,
      extracted_text TEXT,
      uploaded_at    TIMESTAMPTZ DEFAULT NOW(),
      uploaded_by    UUID        REFERENCES auth.users(id)
    );
    ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Public read" ON public.course_materials
      FOR SELECT USING (true);
    CREATE POLICY "Authenticated insert" ON public.course_materials
      FOR INSERT TO authenticated WITH CHECK (auth.uid() = uploaded_by);
  END IF;

  -- The bucket starts public, as the script made it; 20261110000000 makes it
  -- private. Skipped where Storage is not installed.
  IF to_regclass('storage.buckets') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'course-materials') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('course-materials', 'course-materials', true, 20971520, ARRAY[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'image/png',
      'image/jpeg',
      'image/gif',
      'application/zip'
    ]);
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname = 'Authenticated upload to course-materials'
    ) THEN
      CREATE POLICY "Authenticated upload to course-materials"
        ON storage.objects FOR INSERT TO authenticated
        WITH CHECK (bucket_id = 'course-materials');
    END IF;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
