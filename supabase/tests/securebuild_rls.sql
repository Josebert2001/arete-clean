-- SecureBuild RLS check: user A must not see or change user B's data.
-- Paste into the Supabase SQL editor AFTER applying
-- 20261205000000_securebuild.sql and 20261206000000_securebuild_audit.sql. Everything runs inside one transaction that
-- ends in ROLLBACK, so the two test users and their rows never persist.
-- Success = the final SELECT prints 'all SecureBuild RLS checks passed'.
-- Any failed check raises an exception naming it.

BEGIN;

-- Two throwaway users.
INSERT INTO auth.users (id, email, aud, role)
VALUES ('00000000-0000-4000-8000-00000000000a', 'rls-a@example.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-00000000000b', 'rls-b@example.invalid', 'authenticated', 'authenticated');

-- B's project, scan, finding, report and badge, written as the server would.
INSERT INTO sb_projects (id, owner_id, name, category, type, url)
VALUES ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-00000000000b',
        'B project', 'fintech', 'web_app', 'https://b.example.com');
INSERT INTO sb_scans (id, project_id, status, score, grade)
VALUES ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000b1', 'done', 90, 'A');
INSERT INTO sb_findings (scan_id, check_type, finding_key, severity, title)
VALUES ('00000000-0000-4000-8000-0000000000b2', 'headers', 'headers.csp_missing', 'medium', 'No CSP');
INSERT INTO sb_reports (project_id, type, storage_path)
VALUES ('00000000-0000-4000-8000-0000000000b1', 'audit', 'b/report.pdf');
INSERT INTO sb_badges (project_id, scan_id, grade, host, expires_at, public)
VALUES ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000b2', 'A',
        'b.example.com', NOW() + INTERVAL '90 days', FALSE);
INSERT INTO sb_ndpa_responses (project_id, item_key, answer)
VALUES ('00000000-0000-4000-8000-0000000000b1', 'privacy-policy', 'yes');
INSERT INTO sb_checklist_answers (project_id, checklist, item_key, answer)
VALUES ('00000000-0000-4000-8000-0000000000b1', 'payments', 'webhook-signature', 'no');
INSERT INTO sb_wizard_progress (project_id, current_step, threat_model)
VALUES ('00000000-0000-4000-8000-0000000000b1', 3, '{"data":"customer BVNs"}');

-- Act as user A.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

DO $$
DECLARE n INTEGER;
BEGIN
  SELECT count(*) INTO n FROM sb_projects;       IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s projects'; END IF;
  SELECT count(*) INTO n FROM sb_scans;          IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s scans'; END IF;
  SELECT count(*) INTO n FROM sb_findings;       IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s findings'; END IF;
  SELECT count(*) INTO n FROM sb_reports;        IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s reports'; END IF;
  SELECT count(*) INTO n FROM sb_badges;         IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s badges'; END IF;
  SELECT count(*) INTO n FROM sb_ndpa_responses; IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s NDPA answers'; END IF;
  SELECT count(*) INTO n FROM sb_badges_public;  IF n <> 0 THEN RAISE EXCEPTION 'a private badge is public'; END IF;
  SELECT count(*) INTO n FROM sb_checklist_answers; IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s checklist answers'; END IF;
  SELECT count(*) INTO n FROM sb_wizard_progress;   IF n <> 0 THEN RAISE EXCEPTION 'A can read B''s threat model'; END IF;
  UPDATE sb_wizard_progress SET current_step = 1;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'A can change B''s wizard progress'; END IF;
  DELETE FROM sb_checklist_answers;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'A can delete B''s checklist answers'; END IF;

  UPDATE sb_projects SET name = 'hijacked' WHERE id = '00000000-0000-4000-8000-0000000000b1';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'A can rename B''s project'; END IF;
  DELETE FROM sb_projects WHERE id = '00000000-0000-4000-8000-0000000000b1';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'A can delete B''s project'; END IF;
  UPDATE sb_findings SET status = 'fixed';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'A can change B''s findings'; END IF;

  BEGIN
    INSERT INTO sb_ndpa_responses (project_id, item_key, answer)
    VALUES ('00000000-0000-4000-8000-0000000000b1', 'consent', 'yes');
    RAISE EXCEPTION 'A can answer NDPA items on B''s project';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO sb_checklist_answers (project_id, checklist, item_key, answer)
    VALUES ('00000000-0000-4000-8000-0000000000b1', 'wizard', 'auth.hashing', 'yes');
    RAISE EXCEPTION 'A can answer the checklist on B''s project';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO sb_projects (name, category, type, owner_id)
    VALUES ('as B', 'fintech', 'web_app', '00000000-0000-4000-8000-00000000000b');
    RAISE EXCEPTION 'A can create a project owned by B';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- A's own project: may create and edit, may not mark it verified or write a scan.
DO $$
DECLARE pid UUID; n INTEGER;
BEGIN
  INSERT INTO sb_projects (name, category, type, url) VALUES ('A project', 'edtech', 'web_app', 'https://a.example.com')
  RETURNING id INTO pid;

  BEGIN
    UPDATE sb_projects SET verified = TRUE WHERE id = pid;
    RAISE EXCEPTION 'A can mark their own project verified';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO sb_scans (project_id, status, score, grade) VALUES (pid, 'done', 100, 'A');
    RAISE EXCEPTION 'A can write their own scan result';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO sb_badges (project_id, scan_id, grade, host, expires_at)
    VALUES (pid, '00000000-0000-4000-8000-0000000000b2', 'A', 'a.example.com', NOW() + INTERVAL '90 days');
    RAISE EXCEPTION 'A can issue themselves a badge';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  SELECT count(*) INTO n FROM sb_projects; IF n <> 1 THEN RAISE EXCEPTION 'A cannot see their own project'; END IF;
END $$;

SELECT 'all SecureBuild RLS checks passed' AS result;

ROLLBACK;
