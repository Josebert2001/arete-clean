-- The tables setup-supabase.mjs created before the first migration file existed.
-- Safe beside a baseline migration: everything here is IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS course_materials (
  id           UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  course_code  TEXT        NOT NULL,
  course_slug  TEXT        NOT NULL,
  display_name TEXT        NOT NULL,
  file_path    TEXT        NOT NULL,
  file_size    BIGINT,
  file_type    TEXT,
  description  TEXT,
  extracted_text TEXT,
  uploaded_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE course_materials ADD COLUMN IF NOT EXISTS extracted_text TEXT;

ALTER TABLE course_materials DROP COLUMN IF EXISTS file_url;

ALTER TABLE course_materials ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'course_materials' AND policyname = 'Public read'
  ) THEN
    CREATE POLICY "Public read" ON course_materials
      FOR SELECT USING (true);
  END IF;
END $$;

ALTER TABLE course_materials ADD COLUMN IF NOT EXISTS uploaded_by UUID REFERENCES auth.users(id);

DROP POLICY IF EXISTS "Public insert" ON course_materials;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'course_materials' AND policyname = 'Authenticated insert'
  ) THEN
    CREATE POLICY "Authenticated insert" ON course_materials
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = uploaded_by);
  END IF;
END $$;

DROP POLICY IF EXISTS "Public upload to course-materials" ON storage.objects;

DROP POLICY IF EXISTS "Public read from course-materials" ON storage.objects;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects' AND policyname = 'Authenticated upload to course-materials'
  ) THEN
    CREATE POLICY "Authenticated upload to course-materials"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'course-materials');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS user_progress (
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_key TEXT        NOT NULL,
  progress    JSONB       NOT NULL DEFAULT '{}',
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, storage_key)
);

ALTER TABLE user_progress ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_progress' AND policyname = 'Users manage own progress'
  ) THEN
    CREATE POLICY "Users manage own progress" ON user_progress
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS profiles (
  id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT        NOT NULL,
  reg_number  TEXT        NOT NULL,
  level       TEXT        NOT NULL CHECK (level IN ('100L','200L','300L','400L')),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_reg_number_valid'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_reg_number_valid
      CHECK (reg_number ~ '[A-Za-z]' AND reg_number ~ '[0-9]' AND char_length(reg_number) >= 4);
  END IF;
END $$;

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'profiles' AND policyname = 'Users manage own profile'
  ) THEN
    CREATE POLICY "Users manage own profile" ON profiles
      FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
  END IF;
END $$;
