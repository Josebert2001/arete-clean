-- Limits shared by the whole app, saved code runs, and free-plan headroom.
-- Run manually in the Supabase SQL editor after 20260827000000_rate_limits.sql
-- and 20260924000000 (is_admin). Idempotent: safe to re-run. Either order with
-- the deploy: until it is applied the app has no shared AI limit, saves no code
-- runs, and the "Room left" panel on /admin asks for this file.
--
-- consume_rate_limit() bounds one student. Nothing bounded all of them together,
-- so many accounts could still run up the AI bill. The shared counter below is
-- callable by the SERVER ONLY (service_role): a shared counter students could
-- call would let any one of them use up everyone's allowance.

-- 1. The shared daily counter --------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_daily_usage (
  day   DATE    NOT NULL,
  name  TEXT    NOT NULL CHECK (name ~ '^[a-z0-9_-]{1,40}$'),
  used  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name)
);
ALTER TABLE public.app_daily_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_daily_usage FROM PUBLIC, anon, authenticated;

-- Charges one use against today's (UTC) counter and says whether it fitted.
-- The count stops at the limit, so refused requests are not counted.
CREATE OR REPLACE FUNCTION public.consume_app_budget(p_name TEXT, p_limit INTEGER)
RETURNS TABLE (allowed BOOLEAN, used INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_day  DATE := (NOW() AT TIME ZONE 'UTC')::DATE;
  v_used INTEGER;
BEGIN
  IF p_limit IS NULL OR p_limit < 1 THEN
    RAISE EXCEPTION 'consume_app_budget needs a positive limit';
  END IF;
  -- One statement, so concurrent requests queue on the row instead of racing.
  INSERT INTO app_daily_usage AS u (day, name, used) VALUES (v_day, p_name, 1)
  ON CONFLICT (day, name) DO UPDATE SET used = u.used + 1 WHERE u.used < p_limit
  RETURNING u.used INTO v_used;
  IF v_used IS NULL THEN
    RETURN QUERY SELECT FALSE, p_limit;
  ELSE
    RETURN QUERY SELECT TRUE, v_used;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_app_budget(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_app_budget(TEXT, INTEGER) TO service_role;

-- 2. Saved code runs -------------------------------------------------------------
-- A class pressing Run on the same example spends one shared run, not fifty.
-- Holds a one-way hash of the program and its output: no code, no student.
CREATE TABLE IF NOT EXISTS public.code_run_cache (
  run_hash   TEXT        PRIMARY KEY CHECK (run_hash ~ '^[0-9a-f]{64}$'),
  result     JSONB       NOT NULL CHECK (octet_length(result::TEXT) <= 32768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS code_run_cache_created_idx ON public.code_run_cache (created_at);
ALTER TABLE public.code_run_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.code_run_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.code_run_cache TO service_role;

-- 3. Free-plan headroom ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_capacity()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'database_bytes', pg_database_size(current_database()),
    'storage_bytes', (SELECT COALESCE(sum((o.metadata->>'size')::BIGINT), 0) FROM storage.objects o),
    'ai_today', COALESCE((SELECT u.used FROM app_daily_usage u
      WHERE u.name = 'ai' AND u.day = (NOW() AT TIME ZONE 'UTC')::DATE), 0),
    'ai_busiest_7d', COALESCE((SELECT max(u.used) FROM app_daily_usage u
      WHERE u.name = 'ai' AND u.day > (NOW() AT TIME ZONE 'UTC')::DATE - 7), 0)
  );
$$;
REVOKE ALL ON FUNCTION public.app_capacity() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_capacity() TO service_role;

CREATE OR REPLACE FUNCTION public.admin_app_capacity()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  RETURN public.app_capacity();
END;
$$;
REVOKE ALL ON FUNCTION public.admin_app_capacity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_app_capacity() TO authenticated;

-- 4. Daily housekeeping, called by the cron --------------------------------------------
-- Only counters and saved runs. Nothing a student wrote is deleted here.
CREATE OR REPLACE FUNCTION public.prune_usage_records()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM rate_limits WHERE reset_at < NOW() - INTERVAL '1 day';
  DELETE FROM app_daily_usage WHERE day < (NOW() AT TIME ZONE 'UTC')::DATE - 60;
  DELETE FROM code_run_cache WHERE created_at < NOW() - INTERVAL '90 days';
  -- About 5,000 newest, so one busy month cannot fill a free database.
  DELETE FROM code_run_cache WHERE run_hash IN (
    SELECT c.run_hash FROM code_run_cache c ORDER BY c.created_at DESC OFFSET 5000);
END;
$$;
REVOKE ALL ON FUNCTION public.prune_usage_records() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_usage_records() TO service_role;

NOTIFY pgrst, 'reload schema';
