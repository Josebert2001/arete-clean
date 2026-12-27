-- The per-student limits on progress and feedback rows now hold for requests
-- sent at the same moment. Each trigger counted the rows and then allowed the
-- insert, so parallel inserts could all see the same count and go a little over.
-- They now take turns, per student.
-- Run manually in the Supabase SQL editor, after 20261222000000_security_hardening.sql.
-- Idempotent: safe to re-run. If that file is ever re-run, run this one after it.
BEGIN;

DO $$ BEGIN
  IF to_regprocedure('public.limit_progress_rows()') IS NULL THEN
    RAISE EXCEPTION 'Run 20261222000000_security_hardening.sql first. Nothing was changed.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.limit_progress_rows()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  -- An upsert fires this for a record that already exists: always allowed, and
  -- it does not wait.
  IF EXISTS (SELECT 1 FROM user_progress WHERE user_id = NEW.user_id AND storage_key = NEW.storage_key) THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('progress-rows:' || NEW.user_id, 0));
  IF (SELECT count(*) FROM user_progress WHERE user_id = NEW.user_id) >= 60 THEN
    RAISE EXCEPTION 'too many progress records' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.limit_feedback_rows()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  NEW.created_at := NOW();
  PERFORM pg_advisory_xact_lock(hashtextextended('feedback-rows:' || coalesce(NEW.user_id::text, ''), 0));
  IF (SELECT count(*) FROM feedback WHERE user_id = NEW.user_id
      AND created_at > NOW() - INTERVAL '1 day') >= 20 THEN
    RAISE EXCEPTION 'too much feedback for one day' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.limit_progress_rows() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.limit_feedback_rows() FROM PUBLIC, anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
