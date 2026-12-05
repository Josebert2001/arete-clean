-- ============================================================================
--  SecureBuild Phase 2: the payment checklist and the 8-step audit wizard.
--
--  sb_checklist_answers  one row per (project, checklist, item): the builder's
--                        own Yes / No / Not sure / Doesn't apply answers to the
--                        payment checklist and the wizard's questions.
--  sb_wizard_progress    where the builder is in the wizard, so it resumes, and
--                        their threat-model notes (plain text, size-capped).
--
--  Both are the builder's own self-assessment, so — unlike scans, findings and
--  badges — the builder writes them directly, through RLS on the project.
--  Also widens sb_reports.type for the wizard's fix-plan PDF.
--
--  Apply after 20261205000000_securebuild.sql. Safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS sb_checklist_answers (
  project_id UUID        NOT NULL REFERENCES sb_projects(id) ON DELETE CASCADE,
  checklist  TEXT        NOT NULL CHECK (checklist IN ('payments', 'wizard')),
  item_key   TEXT        NOT NULL CHECK (item_key ~ '^[a-z0-9.-]{1,60}$'),
  answer     TEXT        NOT NULL CHECK (answer IN ('yes', 'no', 'not_sure', 'na')),
  note       TEXT        CHECK (note IS NULL OR char_length(note) <= 1000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, checklist, item_key)
);

CREATE TABLE IF NOT EXISTS sb_wizard_progress (
  project_id      UUID        PRIMARY KEY REFERENCES sb_projects(id) ON DELETE CASCADE,
  current_step    SMALLINT    NOT NULL DEFAULT 1 CHECK (current_step BETWEEN 1 AND 8),
  completed_steps SMALLINT[]  NOT NULL DEFAULT '{}'
                  CHECK (completed_steps <@ ARRAY[1, 2, 3, 4, 5, 6, 7, 8]::SMALLINT[]),
  -- Answers to the threat-modelling questions: { question_key: text }.
  threat_model    JSONB       NOT NULL DEFAULT '{}'::JSONB
                  CHECK (jsonb_typeof(threat_model) = 'object' AND octet_length(threat_model::TEXT) <= 8000),
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE sb_checklist_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_wizard_progress   ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON sb_checklist_answers, sb_wizard_progress FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sb_checklist_answers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sb_wizard_progress TO authenticated;

DROP POLICY IF EXISTS "sb_checklist_own" ON sb_checklist_answers;
CREATE POLICY "sb_checklist_own" ON sb_checklist_answers
  FOR ALL TO authenticated
  USING (sb_owns_project(project_id)) WITH CHECK (sb_owns_project(project_id));

DROP POLICY IF EXISTS "sb_wizard_own" ON sb_wizard_progress;
CREATE POLICY "sb_wizard_own" ON sb_wizard_progress
  FOR ALL TO authenticated
  USING (sb_owns_project(project_id)) WITH CHECK (sb_owns_project(project_id));

-- The wizard's fix plan is a third report type. A new constraint name, so
-- /admin's Database setup can tell this file has been applied.
ALTER TABLE sb_reports DROP CONSTRAINT IF EXISTS sb_reports_type_check;
ALTER TABLE sb_reports DROP CONSTRAINT IF EXISTS sb_reports_type_allowed;
ALTER TABLE sb_reports ADD CONSTRAINT sb_reports_type_allowed CHECK (type IN ('audit', 'ndpa', 'wizard'));

NOTIFY pgrst, 'reload schema';
