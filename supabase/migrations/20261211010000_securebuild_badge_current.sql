-- ============================================================================
--  SecureBuild: a public badge is current only while the project still owns
--  the site it was issued for.
--
--  sb_badges_public (20261205000000) called a badge current while it had not
--  expired. Two things now end it sooner:
--    • the project's URL changed, or its verification lapsed — the trigger in
--      20261205000000 clears `verified` and `verified_host`, so a badge for
--      the old host stops being current at once; and
--    • a later check of the live site did not earn a badge (lower grade, or a
--      check that could not finish), or ownership could no longer be proved:
--      api/_securebuild/scan.js now sets the project's badges' expires_at to
--      that moment. No SQL is needed for that part.
--  Same columns as before, so the badge SVG and the verify page are unchanged.
--
--  Apply after 20261205000000_securebuild.sql. Safe to re-run.
-- ============================================================================

-- The rule, named, so /admin's Database setup can tell this file was applied.
CREATE OR REPLACE FUNCTION sb_badge_is_current(p_expires_at TIMESTAMPTZ, p_badge_host TEXT,
                                               p_project_verified BOOLEAN, p_verified_host TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(p_expires_at > NOW() AND p_project_verified AND p_verified_host = p_badge_host, FALSE);
$$;
-- Anyone reading the public view calls it; it reads no table.
GRANT EXECUTE ON FUNCTION sb_badge_is_current(TIMESTAMPTZ, TEXT, BOOLEAN, TEXT) TO anon, authenticated;

-- An owner-executed view (security_invoker off), so anon needs no grant on the
-- tables underneath.
CREATE OR REPLACE VIEW sb_badges_public AS
  SELECT b.id, b.grade, b.host, p.name AS project_name, b.issued_at, b.expires_at,
         sb_badge_is_current(b.expires_at, b.host, p.verified, p.verified_host) AS current
    FROM sb_badges b
    JOIN sb_projects p ON p.id = b.project_id
   WHERE b.public;

REVOKE ALL ON sb_badges_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON sb_badges_public TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
