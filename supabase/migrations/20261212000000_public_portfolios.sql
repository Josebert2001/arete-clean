-- --- Public portfolios ------------------------------------------------------
-- Run manually in the Supabase SQL editor. Needs 20260924000000 (is_admin()).
-- Idempotent: safe to re-run.
--
-- A learner's portfolio (/portfolio) is a single JSON document they write and
-- choose to publish at /p/<handle>. What it shows about finished rooms and labs
-- is a snapshot taken from their own progress when they save, so it is
-- SELF-REPORTED: user_progress is written by the client. The public page says
-- so in as many words.
--
-- Access:
--   * authenticated: read, create, change and delete their OWN row only (RLS),
--     and only the columns a learner should control. `hidden` is not among
--     them, so a moderator's decision cannot be undone by the learner.
--   * anon: nothing on the table. A published page is read ONLY through
--     get_public_portfolio(handle), which returns one row by exact handle and
--     never a list, so portfolios cannot be enumerated.
-- The row goes with the account: ON DELETE CASCADE from auth.users, which is
-- what api/account/delete.js removes last.

CREATE TABLE IF NOT EXISTS public.portfolios (
  user_id     UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  handle      TEXT NOT NULL,
  published   BOOLEAN NOT NULL DEFAULT false,
  hidden      BOOLEAN NOT NULL DEFAULT false,
  content     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE public.portfolios ADD CONSTRAINT portfolios_handle_format
    CHECK (handle ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.portfolios ADD CONSTRAINT portfolios_content_object
    CHECK (jsonb_typeof(content) = 'object');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- The editor caps every field well under this; the limit stops a hand-written
-- request from storing megabytes behind a public URL.
DO $$ BEGIN
  ALTER TABLE public.portfolios ADD CONSTRAINT portfolios_content_size
    CHECK (pg_column_size(content) <= 65536);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS portfolios_handle_key ON public.portfolios (handle);

CREATE OR REPLACE FUNCTION public.portfolios_touch()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS portfolios_touch ON public.portfolios;
CREATE TRIGGER portfolios_touch BEFORE UPDATE ON public.portfolios
  FOR EACH ROW EXECUTE FUNCTION public.portfolios_touch();

ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "portfolios_select_own" ON public.portfolios;
CREATE POLICY "portfolios_select_own" ON public.portfolios
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "portfolios_insert_own" ON public.portfolios;
CREATE POLICY "portfolios_insert_own" ON public.portfolios
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "portfolios_update_own" ON public.portfolios;
CREATE POLICY "portfolios_update_own" ON public.portfolios
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "portfolios_delete_own" ON public.portfolios;
CREATE POLICY "portfolios_delete_own" ON public.portfolios
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Supabase grants every new public table to anon and authenticated by default.
REVOKE ALL ON public.portfolios FROM anon;
REVOKE ALL ON public.portfolios FROM authenticated;
GRANT SELECT ON public.portfolios TO authenticated;
GRANT INSERT (user_id, handle, published, content) ON public.portfolios TO authenticated;
-- user_id is in the UPDATE list only because an upsert rewrites every column
-- it sends; the policy's WITH CHECK keeps it equal to auth.uid().
GRANT UPDATE (user_id, handle, published, content) ON public.portfolios TO authenticated;
GRANT DELETE ON public.portfolios TO authenticated;

CREATE OR REPLACE FUNCTION public.get_public_portfolio(p_handle TEXT)
RETURNS TABLE (handle TEXT, content JSONB, updated_at TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT p.handle, p.content, p.updated_at
    FROM portfolios p
   WHERE p.handle = lower(trim(p_handle))
     AND p.published
     AND NOT p.hidden;
$$;
REVOKE ALL ON FUNCTION public.get_public_portfolio(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_portfolio(TEXT) TO anon, authenticated;

-- Admins: take a page down (the learner can still edit, but not republish it):
--   UPDATE public.portfolios SET hidden = true WHERE handle = '<handle>';
-- and put it back with hidden = false.
CREATE OR REPLACE FUNCTION public.admin_set_portfolio_hidden(p_handle TEXT, p_hidden BOOLEAN)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  -- IS NOT TRUE, not NOT: a NULL answer must refuse too.
  IF public.is_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Only admins can hide a portfolio.' USING ERRCODE = '42501';
  END IF;
  UPDATE portfolios SET hidden = p_hidden WHERE handle = lower(trim(p_handle));
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_portfolio_hidden(TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_portfolio_hidden(TEXT, BOOLEAN) TO authenticated;

NOTIFY pgrst, 'reload schema';
