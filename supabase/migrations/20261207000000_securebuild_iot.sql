-- ============================================================================
--  SecureBuild Phase 3a — IoT checklist answers
--
--  Widens sb_checklist_answers.checklist to accept 'iot' (the IoT device
--  checklist at /securebuild/projects/:id/iot). No new table: IoT answers are
--  self-assessment like the payment and audit answers, under the same RLS.
--
--  Apply after 20261206000000_securebuild_audit.sql. Safe to re-run.
-- ============================================================================

ALTER TABLE sb_checklist_answers DROP CONSTRAINT IF EXISTS sb_checklist_answers_checklist_check;
ALTER TABLE sb_checklist_answers DROP CONSTRAINT IF EXISTS sb_checklist_answers_checklist_allowed;
ALTER TABLE sb_checklist_answers ADD CONSTRAINT sb_checklist_answers_checklist_allowed
  CHECK (checklist IN ('payments', 'wizard', 'iot'));

NOTIFY pgrst, 'reload schema';
