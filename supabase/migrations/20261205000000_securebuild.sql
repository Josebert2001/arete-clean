-- SecureBuild, Phase 1: builder profiles, projects, ownership verification,
-- scans and findings, NDPA checklist answers, reports, badges and an audit log.
-- Run manually in the Supabase SQL editor, like every other migration here.
-- Idempotent: safe to re-run. Needs 20260924000000 (is_admin()) applied first.
-- Either order with the deploy: every SecureBuild page says "not set up yet"
-- until these tables exist, and nothing else in the app reads them.
--
-- WHO WRITES WHAT
-- A student may write only what they could honestly type themselves: their
-- builder profile, a project's name/description/category/type/URL, NDPA
-- answers, a finding's status (open / fixed / accepted) and whether a badge is
-- public. Everything that is a RESULT is written by api/securebuild/[action].js
-- on the service role, after it has done the work:
--   sb_projects.verified / verified_at / verify_method  (after the DNS or file check)
--   sb_scans, sb_findings                               (after the scan)
--   sb_reports, sb_badges                               (generated from those)
--   sb_audit_events                                     (every verify, scan, report)
-- So a forged "verified", score or badge needs the service-role key, not an
-- account. Same pattern as premium_passes (20261108000000).
--
-- The verify token is generated here and readable by the owner (they have to
-- publish it). Changing a project's URL issues a new token and clears the
-- verification, so proof for one host can never carry over to another.

-- ─── Builder profile (the five onboarding questions) ─────────────────────────
CREATE TABLE IF NOT EXISTS sb_profiles (
  user_id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  platform_found   TEXT        NOT NULL CHECK (platform_found IN
                     ('x', 'nairaland', 'whatsapp_telegram', 'linkedin', 'reddit',
                      'stack_overflow', 'hub_unipod', 'other')),
  builder_type     TEXT        NOT NULL CHECK (builder_type IN
                     ('startup_founder', 'student_developer', 'freelance_developer',
                      'iot_maker', 'sme_tech_team')),
  product_category TEXT        NOT NULL CHECK (product_category IN
                     ('fintech', 'healthtech', 'edtech', 'ecommerce', 'iot_device',
                      'agritech', 'other')),
  main_concern     TEXT        NOT NULL CHECK (main_concern IN
                     ('ndpa_compliance', 'pentest_cost', 'payment_api_security',
                      'how_to_audit', 'protecting_user_data', 'iot_firmware',
                      'free_tools', 'got_hacked', 'other')),
  concern_other    TEXT        CHECK (concern_other IS NULL OR char_length(concern_other) <= 200),
  prior_audit      TEXT        NOT NULL CHECK (prior_audit IN ('never', 'once', 'regularly')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Projects ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sb_projects (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      UUID        NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT        NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  description   TEXT        CHECK (description IS NULL OR char_length(description) <= 500),
  category      TEXT        NOT NULL CHECK (category IN
                  ('fintech', 'healthtech', 'edtech', 'ecommerce', 'iot_device', 'agritech', 'other')),
  type          TEXT        NOT NULL CHECK (type IN ('web_app', 'mobile_app', 'api', 'iot_device')),
  url           TEXT        CHECK (url IS NULL OR (char_length(url) <= 300 AND url ~* '^https?://')),
  repo_url      TEXT        CHECK (repo_url IS NULL OR (char_length(repo_url) <= 300
                                   AND repo_url ~* '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?$')),
  verify_token  TEXT        NOT NULL DEFAULT replace(gen_random_uuid()::TEXT, '-', ''),
  verified      BOOLEAN     NOT NULL DEFAULT FALSE,
  verified_host TEXT,
  verify_method TEXT        CHECK (verify_method IS NULL OR verify_method IN ('dns', 'file')),
  verified_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sb_projects_owner_idx ON sb_projects (owner_id, created_at DESC);

-- A new URL means new proof. Column privileges are checked on the columns a
-- statement names, not on what a BEFORE trigger writes into NEW, so this runs
-- for a student's own UPDATE without granting them those columns.
CREATE OR REPLACE FUNCTION sb_projects_reset_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.url IS DISTINCT FROM OLD.url THEN
    NEW.verified      := FALSE;
    NEW.verified_host := NULL;
    NEW.verify_method := NULL;
    NEW.verified_at   := NULL;
    NEW.verify_token  := replace(gen_random_uuid()::TEXT, '-', '');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sb_projects_reset_verification ON sb_projects;
CREATE TRIGGER sb_projects_reset_verification
  BEFORE UPDATE OF url ON sb_projects
  FOR EACH ROW EXECUTE FUNCTION sb_projects_reset_verification();

-- ─── Scans and findings ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sb_scans (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID        NOT NULL REFERENCES sb_projects(id) ON DELETE CASCADE,
  requested_by UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  status       TEXT        NOT NULL DEFAULT 'queued'
                           CHECK (status IN ('queued', 'running', 'done', 'failed')),
  -- What this scan looked at: the verified live URL, an uploaded file, a public repo.
  sources      TEXT[]      NOT NULL DEFAULT '{}',
  target_host  TEXT,
  score        INTEGER     CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  grade        TEXT        CHECK (grade IS NULL OR grade IN ('A', 'B', 'C', 'D', 'F')),
  error        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at   TIMESTAMPTZ,
  finished_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS sb_scans_project_idx ON sb_scans (project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sb_findings (
  id              BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  scan_id         UUID        NOT NULL REFERENCES sb_scans(id) ON DELETE CASCADE,
  check_type      TEXT        NOT NULL,
  -- Key into src/data/securebuild/findings.js, which holds the explanation, the
  -- fixes per framework, the OWASP reference and the lesson link. Kept out of
  -- the row so a better fix reaches every past scan without a backfill.
  finding_key     TEXT        NOT NULL CHECK (finding_key ~ '^[a-z0-9_.-]{1,60}$'),
  severity        TEXT        NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  title           TEXT        NOT NULL CHECK (char_length(title) <= 200),
  -- Never a secret: secrets are masked before they reach this column.
  evidence_masked TEXT        CHECK (evidence_masked IS NULL OR char_length(evidence_masked) <= 1000),
  location        TEXT        CHECK (location IS NULL OR char_length(location) <= 300),
  detail          JSONB       NOT NULL DEFAULT '{}'::JSONB,
  owasp_ref       TEXT,
  module_link     TEXT,
  status          TEXT        NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fixed', 'accepted')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sb_findings_scan_idx ON sb_findings (scan_id);

-- ─── NDPA checklist answers ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sb_ndpa_responses (
  project_id UUID        NOT NULL REFERENCES sb_projects(id) ON DELETE CASCADE,
  item_key   TEXT        NOT NULL CHECK (item_key ~ '^[a-z0-9-]{1,40}$'),
  answer     TEXT        NOT NULL CHECK (answer IN ('yes', 'no', 'not_sure')),
  note       TEXT        CHECK (note IS NULL OR char_length(note) <= 1000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, item_key)
);

-- ─── Reports and badges ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sb_reports (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID        NOT NULL REFERENCES sb_projects(id) ON DELETE CASCADE,
  scan_id      UUID        REFERENCES sb_scans(id) ON DELETE SET NULL,
  type         TEXT        NOT NULL CHECK (type IN ('audit', 'ndpa')),
  storage_path TEXT        NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sb_reports_project_idx ON sb_reports (project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sb_badges (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID        NOT NULL REFERENCES sb_projects(id) ON DELETE CASCADE,
  scan_id    UUID        NOT NULL REFERENCES sb_scans(id) ON DELETE CASCADE,
  grade      TEXT        NOT NULL CHECK (grade IN ('A', 'B')),
  host       TEXT        NOT NULL,
  issued_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  public     BOOLEAN     NOT NULL DEFAULT FALSE,
  CHECK (expires_at > issued_at),
  UNIQUE (scan_id)
);

CREATE INDEX IF NOT EXISTS sb_badges_project_idx ON sb_badges (project_id, issued_at DESC);

-- ─── Audit log: who scanned what, when ───────────────────────────────────────
-- Written only by the server. Never holds a secret or a file's contents.
CREATE TABLE IF NOT EXISTS sb_audit_events (
  id         BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  project_id UUID        REFERENCES sb_projects(id) ON DELETE SET NULL,
  action     TEXT        NOT NULL CHECK (action IN
               ('verify', 'scan', 'report', 'badge', 'upload_deleted', 'denied')),
  target     TEXT        CHECK (target IS NULL OR char_length(target) <= 300),
  outcome    TEXT        NOT NULL CHECK (char_length(outcome) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sb_audit_events_user_idx ON sb_audit_events (user_id, created_at DESC);

-- ─── Row-level security on every table ───────────────────────────────────────
ALTER TABLE sb_profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_projects       ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_scans          ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_findings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_ndpa_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_reports        ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_badges         ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_audit_events   ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON sb_profiles, sb_projects, sb_scans, sb_findings, sb_ndpa_responses,
              sb_reports, sb_badges, sb_audit_events FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON sb_profiles TO authenticated;
GRANT SELECT, DELETE ON sb_projects TO authenticated;
GRANT INSERT (name, description, category, type, url, repo_url) ON sb_projects TO authenticated;
GRANT UPDATE (name, description, category, type, url, repo_url) ON sb_projects TO authenticated;
GRANT SELECT ON sb_scans TO authenticated;
GRANT SELECT ON sb_findings TO authenticated;
GRANT UPDATE (status) ON sb_findings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sb_ndpa_responses TO authenticated;
GRANT SELECT ON sb_reports TO authenticated;
GRANT SELECT ON sb_badges TO authenticated;
GRANT UPDATE (public) ON sb_badges TO authenticated;
-- sb_audit_events: no grant at all. Admins read it through the service role.

-- Ownership test used by every child table. SECURITY DEFINER so the policies
-- below do not each re-run sb_projects' own policy; it only ever answers for
-- the caller, never reveals anything else.
CREATE OR REPLACE FUNCTION sb_owns_project(p_project UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM sb_projects WHERE id = p_project AND owner_id = auth.uid());
$$;

REVOKE ALL ON FUNCTION sb_owns_project(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_owns_project(UUID) TO authenticated;

DROP POLICY IF EXISTS sb_profiles_own ON sb_profiles;
CREATE POLICY sb_profiles_own ON sb_profiles
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS sb_projects_select_own ON sb_projects;
CREATE POLICY sb_projects_select_own ON sb_projects
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS sb_projects_insert_own ON sb_projects;
CREATE POLICY sb_projects_insert_own ON sb_projects
  FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS sb_projects_update_own ON sb_projects;
CREATE POLICY sb_projects_update_own ON sb_projects
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS sb_projects_delete_own ON sb_projects;
CREATE POLICY sb_projects_delete_own ON sb_projects
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS sb_scans_select_own ON sb_scans;
CREATE POLICY sb_scans_select_own ON sb_scans
  FOR SELECT TO authenticated USING (sb_owns_project(project_id));

DROP POLICY IF EXISTS sb_findings_select_own ON sb_findings;
CREATE POLICY sb_findings_select_own ON sb_findings
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM sb_scans s WHERE s.id = scan_id AND sb_owns_project(s.project_id)));
DROP POLICY IF EXISTS sb_findings_update_own ON sb_findings;
CREATE POLICY sb_findings_update_own ON sb_findings
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM sb_scans s WHERE s.id = scan_id AND sb_owns_project(s.project_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM sb_scans s WHERE s.id = scan_id AND sb_owns_project(s.project_id)));

DROP POLICY IF EXISTS sb_ndpa_own ON sb_ndpa_responses;
CREATE POLICY sb_ndpa_own ON sb_ndpa_responses
  FOR ALL TO authenticated
  USING (sb_owns_project(project_id)) WITH CHECK (sb_owns_project(project_id));

DROP POLICY IF EXISTS sb_reports_select_own ON sb_reports;
CREATE POLICY sb_reports_select_own ON sb_reports
  FOR SELECT TO authenticated USING (sb_owns_project(project_id));

DROP POLICY IF EXISTS sb_badges_select_own ON sb_badges;
CREATE POLICY sb_badges_select_own ON sb_badges
  FOR SELECT TO authenticated USING (sb_owns_project(project_id));
DROP POLICY IF EXISTS sb_badges_update_own ON sb_badges;
CREATE POLICY sb_badges_update_own ON sb_badges
  FOR UPDATE TO authenticated
  USING (sb_owns_project(project_id)) WITH CHECK (sb_owns_project(project_id));

-- ─── Public badge verification ───────────────────────────────────────────────
-- What /securebuild/verify/<id> and the embeddable SVG may show: only badges
-- the owner made public, and only the grade, host, project name and dates.
-- An owner-executed view (security_invoker off), so anon needs no grant on the
-- tables underneath.
CREATE OR REPLACE VIEW sb_badges_public AS
  SELECT b.id, b.grade, b.host, p.name AS project_name, b.issued_at, b.expires_at,
         (b.expires_at > NOW()) AS current
    FROM sb_badges b
    JOIN sb_projects p ON p.id = b.project_id
   WHERE b.public;

REVOKE ALL ON sb_badges_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON sb_badges_public TO anon, authenticated;

-- ─── Admin research dashboard ────────────────────────────────────────────────
-- Aggregates and a pseudonymous export only: no user ids, names or emails.
CREATE OR REPLACE FUNCTION sb_admin_profile_export()
RETURNS TABLE (record_id BIGINT, platform_found TEXT, builder_type TEXT,
               product_category TEXT, main_concern TEXT, prior_audit TEXT,
               created_at TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT row_number() OVER (ORDER BY p.created_at, p.user_id),
           p.platform_found, p.builder_type, p.product_category,
           p.main_concern, p.prior_audit, p.created_at
      FROM sb_profiles p
     ORDER BY p.created_at, p.user_id;
END;
$$;

REVOKE ALL ON FUNCTION sb_admin_profile_export() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_profile_export() TO authenticated;

CREATE OR REPLACE FUNCTION sb_admin_scan_stats()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v JSONB;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;
  WITH done AS (
    SELECT * FROM sb_scans WHERE status = 'done' AND score IS NOT NULL
  ), per_project AS (
    SELECT project_id,
           (array_agg(score ORDER BY created_at))[1]      AS first_score,
           (array_agg(score ORDER BY created_at DESC))[1] AS last_score,
           count(*) AS n
      FROM done GROUP BY project_id
  )
  SELECT jsonb_build_object(
    'projects', (SELECT count(*) FROM sb_projects),
    'verified_projects', (SELECT count(*) FROM sb_projects WHERE verified),
    'scans', (SELECT count(*) FROM done),
    'average_score', (SELECT round(avg(score)::NUMERIC, 1) FROM done),
    'average_improvement', (SELECT round(avg(last_score - first_score)::NUMERIC, 1)
                              FROM per_project WHERE n > 1),
    'top_findings', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('finding_key', finding_key, 'count', c) ORDER BY c DESC)
        FROM (SELECT f.finding_key, count(*) AS c
                FROM sb_findings f JOIN done d ON d.id = f.scan_id
               GROUP BY f.finding_key ORDER BY c DESC LIMIT 10) t), '[]'::JSONB)
  ) INTO v;
  RETURN v;
END;
$$;

REVOKE ALL ON FUNCTION sb_admin_scan_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_scan_stats() TO authenticated;

-- ─── Storage: uploads to scan, and generated reports ─────────────────────────
-- Both private. Uploads live under "<uid>/<file>", so the folder is the proof
-- of who uploaded an object; the scanner deletes each one as soon as it has
-- read it, and the daily sweep removes anything a failed scan left behind.
-- Reports have no student policy at all: the server hands out short signed links.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('securebuild-uploads', 'securebuild-uploads', false, 20971520)
ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('securebuild-reports', 'securebuild-reports', false, 10485760)
ON CONFLICT (id) DO NOTHING;
UPDATE storage.buckets SET public = false WHERE id = 'securebuild-uploads';
UPDATE storage.buckets SET public = false WHERE id = 'securebuild-reports';

DROP POLICY IF EXISTS "SecureBuild owners upload to own folder" ON storage.objects;
CREATE POLICY "SecureBuild owners upload to own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'securebuild-uploads'
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    AND name ~ '^[0-9a-f-]{36}/[0-9]+-[a-z0-9]+\.(zip|json|txt)$'
  );

DROP POLICY IF EXISTS "SecureBuild owners delete own uploads" ON storage.objects;
CREATE POLICY "SecureBuild owners delete own uploads" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'securebuild-uploads'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

NOTIFY pgrst, 'reload schema';
