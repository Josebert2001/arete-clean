-- SecureBuild Student Auditor check: who can see and do what in a review.
-- Paste into the Supabase SQL editor AFTER applying every SecureBuild
-- migration up to 20261211000000_securebuild_reviewer_redaction.sql.
-- Everything runs inside one transaction that ends in ROLLBACK, so the test
-- users, projects and reviews never persist.
-- Success = the final SELECT prints 'all SecureBuild auditor checks passed'.
-- Any failed check raises an exception naming it.
--
-- Cast: B is a builder, A and C are student auditors, X is any other signed-in
-- user, M is an admin.

BEGIN;

-- Runs a statement as the current role and fails the test if it succeeds.
CREATE FUNCTION pg_temp.must_fail(p_sql TEXT, p_label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    RETURN;
  END;
  RAISE EXCEPTION 'should have been refused: %', p_label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.must_fail(TEXT, TEXT) TO anon, authenticated;

CREATE FUNCTION pg_temp.act_as(p_user TEXT) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::TEXT, true);
$$;
GRANT EXECUTE ON FUNCTION pg_temp.act_as(TEXT) TO anon, authenticated;

-- ─── Set-up, written as the server and an admin would ───────────────────────
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-4000-8000-0000000000b0', 'sb-builder@example.test'),
  ('00000000-0000-4000-8000-0000000000a0', 'sb-auditor-a@example.test'),
  ('00000000-0000-4000-8000-0000000000c0', 'sb-auditor-c@example.test'),
  ('00000000-0000-4000-8000-000000000010', 'sb-stranger@example.test'),
  ('00000000-0000-4000-8000-0000000000e0', 'sb-admin@example.test');
INSERT INTO user_roles (user_id, role) VALUES ('00000000-0000-4000-8000-0000000000e0', 'admin');

-- A and C have solved 12 Security rooms; X has solved 3.
INSERT INTO user_progress (user_id, storage_key, progress)
SELECT u, 'security-progress-v1', jsonb_build_object('completedModules',
         (SELECT jsonb_agg('sec-room-' || g) FROM generate_series(1, n) g))
  FROM (VALUES ('00000000-0000-4000-8000-0000000000a0'::UUID, 12),
               ('00000000-0000-4000-8000-0000000000c0'::UUID, 12),
               ('00000000-0000-4000-8000-000000000010'::UUID, 3)) v(u, n);

-- B's two research profiles: B opted out, X did not.
INSERT INTO sb_profiles (user_id, platform_found, builder_type, product_category, main_concern, prior_audit, research_opt_out) VALUES
  ('00000000-0000-4000-8000-0000000000b0', 'x', 'startup_founder', 'ecommerce', 'payment_api_security', 'never', TRUE),
  ('00000000-0000-4000-8000-000000000010', 'linkedin', 'student_developer', 'edtech', 'free_tools', 'once', FALSE);

-- B's product, with everything that must never reach an auditor.
INSERT INTO sb_projects (id, owner_id, name, category, type, url, repo_url, verified, verified_host) VALUES
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000b0', 'Ade Shop', 'ecommerce', 'web_app',
   'https://www.ade-shop.com.ng/', 'https://github.com/adebayo-dev/ade-shop-api', TRUE, 'www.ade-shop.com.ng'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000b0', 'Second product', 'fintech', 'api', NULL, NULL, FALSE, NULL),
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000b0', 'Third product', 'edtech', 'web_app', NULL, NULL, FALSE, NULL),
  ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000b0', 'Fourth product', 'agritech', 'mobile_app', NULL, NULL, FALSE, NULL);
INSERT INTO sb_scans (id, project_id, status, sources, target_host, score, grade, finished_at) VALUES
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000f1', 'done', '{url,repo}', 'www.ade-shop.com.ng', 71, 'C', NOW());
INSERT INTO sb_findings (scan_id, check_type, finding_key, severity, title, evidence_masked, location) VALUES
  ('00000000-0000-4000-8000-0000000000d1', 'tls', 'tls.no_redirect', 'medium', 't',
   'http://www.ade-shop.com.ng/ answered 200 instead of redirecting to https://.', 'http://www.ade-shop.com.ng/'),
  ('00000000-0000-4000-8000-0000000000d1', 'site', 'scan.offsite_redirect', 'info', 't',
   'The home page redirects to https://adeshopglobal.example/.', NULL),
  ('00000000-0000-4000-8000-0000000000d1', 'headers', 'cookies.no_secure', 'medium', 't',
   'Cookies without Secure: adeshop_session', NULL),
  ('00000000-0000-4000-8000-0000000000d1', 'secrets', 'secrets.paystack_secret', 'critical', 't',
   'Found in ade-shop-api/src/pay.js on line 4: sk_live_••••••••3f9a', 'ade-shop-api/src/pay.js:4');
INSERT INTO sb_wizard_progress (project_id, threat_model) VALUES
  ('00000000-0000-4000-8000-0000000000f1', '{"assets": "Card payments taken on ADE-SHOP.com.ng by Ade Shop customers"}');
INSERT INTO sb_review_requests (id, project_id, owner_id, status, consented_at) VALUES
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000b0', 'open', NOW()),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000b0', 'open', NOW()),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000b0', 'open', NOW()),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000b0', 'open', NOW());

SET LOCAL ROLE authenticated;

-- ─── Applying ────────────────────────────────────────────────────────────────
SELECT pg_temp.act_as('00000000-0000-4000-8000-000000000010');
SELECT pg_temp.must_fail($$SELECT sb_apply_auditor('I would like to help builders stay safe.', TRUE)$$, 'X applies with 3 rooms');
SELECT pg_temp.must_fail($$SELECT * FROM sb_open_reviews()$$, 'X lists open reviews');
SELECT pg_temp.must_fail($$SELECT sb_claim_review('00000000-0000-4000-8000-000000000101')$$, 'X claims a review');

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
SELECT pg_temp.must_fail($$SELECT sb_apply_auditor('I would like to help builders stay safe.', FALSE)$$, 'A applies without agreeing');
DO $$ BEGIN
  IF sb_apply_auditor('I would like to help builders stay safe.', TRUE) <> 'applied' THEN RAISE EXCEPTION 'A cannot apply'; END IF;
END $$;
SELECT pg_temp.must_fail($$SELECT * FROM sb_open_reviews()$$, 'A lists reviews before approval');
SELECT pg_temp.must_fail($$SELECT sb_admin_set_auditor('00000000-0000-4000-8000-0000000000a0', 'approved')$$, 'A approves themselves');
SELECT pg_temp.must_fail($$UPDATE sb_auditors SET status = 'approved'$$, 'A writes sb_auditors');
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000c0');
SELECT sb_apply_auditor('Reviewing is how I learn defensive work.', TRUE);

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000e0');
SELECT sb_admin_set_auditor('00000000-0000-4000-8000-0000000000a0', 'approved');
SELECT sb_admin_set_auditor('00000000-0000-4000-8000-0000000000c0', 'approved');

-- ─── The builder ─────────────────────────────────────────────────────────────
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000b0');
DO $$ DECLARE n INTEGER; BEGIN
  SELECT count(*) INTO n FROM sb_review_requests; IF n <> 4 THEN RAISE EXCEPTION 'B cannot see their requests'; END IF;
END $$;
SELECT pg_temp.must_fail($$SELECT auditor_id FROM sb_review_requests$$, 'B reads who the auditor is');
SELECT pg_temp.must_fail($$SELECT payout_kobo FROM sb_review_requests$$, 'B reads the payout');
SELECT pg_temp.must_fail($$SELECT held_body FROM sb_review_requests$$, 'B reads a held review');
SELECT pg_temp.must_fail($$SELECT admin_note FROM sb_review_requests$$, 'B reads the admin note');
SELECT pg_temp.must_fail($$UPDATE sb_review_requests SET status = 'submitted'$$, 'B changes a request');
SELECT pg_temp.must_fail($$INSERT INTO sb_review_requests (project_id, owner_id, status, consented_at)
  VALUES ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000b0', 'open', NOW())$$, 'B opens a request without the server');
SELECT pg_temp.must_fail($$SELECT * FROM sb_open_reviews()$$, 'B lists the reviewer queue');
SELECT pg_temp.must_fail($$SELECT * FROM sb_review_payment_records$$, 'B reads payment records');
SELECT pg_temp.must_fail($$SELECT * FROM sb_admin_reviews()$$, 'B reads the admin list');
SELECT pg_temp.must_fail($$SELECT * FROM sb_admin_profile_export()$$, 'B exports research profiles');

-- ─── Claiming and reading ────────────────────────────────────────────────────
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
DO $$ DECLARE n INTEGER; t TEXT; BEGIN
  SELECT count(*), string_agg(o::TEXT, ' ') INTO n, t FROM sb_open_reviews() o;
  IF n <> 4 THEN RAISE EXCEPTION 'A sees % open reviews, expected 4', n; END IF;
  IF t ~* 'ade|github|shop' THEN RAISE EXCEPTION 'the open queue names the product: %', t; END IF;
END $$;
SELECT pg_temp.must_fail($$SELECT sb_review_material('00000000-0000-4000-8000-000000000101')$$, 'A reads material before claiming');
SELECT sb_claim_review('00000000-0000-4000-8000-000000000101');

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000c0');
SELECT pg_temp.must_fail($$SELECT sb_claim_review('00000000-0000-4000-8000-000000000101')$$, 'C takes A''s claim');
SELECT pg_temp.must_fail($$SELECT sb_review_material('00000000-0000-4000-8000-000000000101')$$, 'C reads A''s material');
SELECT pg_temp.must_fail($$SELECT sb_submit_review('00000000-0000-4000-8000-000000000101', repeat('s', 30), repeat('b', 250))$$, 'C submits on A''s claim');

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
DO $$ DECLARE m JSONB; t TEXT; BEGIN
  m := sb_review_material('00000000-0000-4000-8000-000000000101');
  t := m::TEXT;
  IF t ~* 'ade.?shop|adebayo|github|sk_live_[a-z0-9]{6}' THEN RAISE EXCEPTION 'the material identifies the product or a secret: %', t; END IF;
  IF m -> 'project' ->> 'type' <> 'web_app' THEN RAISE EXCEPTION 'the material lost the product type'; END IF;
  IF jsonb_array_length(m -> 'scan' -> 'findings') <> 4 THEN RAISE EXCEPTION 'the material lost findings'; END IF;
  IF t NOT LIKE '%[hidden]%' THEN RAISE EXCEPTION 'nothing was redacted: %', t; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(m -> 'scan' -> 'findings') f
              WHERE f ->> 'finding_key' = 'scan.offsite_redirect' AND f ->> 'evidence_masked' IS NOT NULL) THEN
    RAISE EXCEPTION 'the off-site redirect address reached the auditor';
  END IF;
  IF m ? 'name' OR m -> 'project' ? 'name' OR m -> 'project' ? 'url' THEN RAISE EXCEPTION 'the material has a name or URL key'; END IF;
END $$;

-- ─── Held first reviews ──────────────────────────────────────────────────────
SELECT pg_temp.must_fail($$SELECT sb_submit_review('00000000-0000-4000-8000-000000000101', 'too short', 'too short')$$, 'A submits an empty review');
DO $$ BEGIN
  IF sb_submit_review('00000000-0000-4000-8000-000000000101', 'First draft summary of the review.', repeat('First draft body. ', 15)) <> 'held' THEN
    RAISE EXCEPTION 'A''s first review was not held';
  END IF;
END $$;

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000b0');
DO $$ DECLARE s TEXT; v TEXT; BEGIN
  SELECT status, review_summary INTO s, v FROM sb_review_requests WHERE id = '00000000-0000-4000-8000-000000000101';
  IF s <> 'held' OR v IS NOT NULL THEN RAISE EXCEPTION 'B can read a held review (status %, summary %)', s, v; END IF;
END $$;

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
SELECT pg_temp.must_fail($$SELECT sb_admin_publish_review('00000000-0000-4000-8000-000000000101')$$, 'A publishes their own review');

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000e0');
SELECT sb_admin_return_review('00000000-0000-4000-8000-000000000101', 'Explain the secret finding in plain words.');

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
DO $$ DECLARE m JSONB; BEGIN
  m := sb_review_material('00000000-0000-4000-8000-000000000101');
  IF m -> 'draft' ->> 'admin_note' IS NULL OR m -> 'draft' ->> 'body' IS NULL THEN RAISE EXCEPTION 'a returned review lost its draft or note'; END IF;
  IF sb_submit_review('00000000-0000-4000-8000-000000000101', 'Second draft summary of the review.', repeat('Second draft body. ', 15)) <> 'held' THEN
    RAISE EXCEPTION 'the resubmitted first review was not held';
  END IF;
END $$;

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000e0');
SELECT sb_admin_publish_review('00000000-0000-4000-8000-000000000101');

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000b0');
DO $$ DECLARE s TEXT; v TEXT; BEGIN
  SELECT status, review_summary INTO s, v FROM sb_review_requests WHERE id = '00000000-0000-4000-8000-000000000101';
  IF s <> 'submitted' OR v <> 'Second draft summary of the review.' THEN RAISE EXCEPTION 'B cannot read the published review'; END IF;
END $$;

-- ─── At most two in hand, and drafts never pass to another auditor ──────────
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
SELECT sb_claim_review('00000000-0000-4000-8000-000000000102');
SELECT sb_submit_review('00000000-0000-4000-8000-000000000102', 'Review two summary, held for a check.', repeat('Review two body. ', 15));
SELECT sb_claim_review('00000000-0000-4000-8000-000000000103');
SELECT pg_temp.must_fail($$SELECT sb_claim_review('00000000-0000-4000-8000-000000000104')$$, 'a new auditor takes a third review while two are in hand');

SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000e0');
SELECT sb_admin_return_review('00000000-0000-4000-8000-000000000102', 'Please add which fix to do first.');
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
SELECT sb_release_review('00000000-0000-4000-8000-000000000102');
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000c0');
SELECT sb_claim_review('00000000-0000-4000-8000-000000000102');
DO $$ BEGIN
  IF sb_review_material('00000000-0000-4000-8000-000000000102') ? 'draft' THEN RAISE EXCEPTION 'A''s draft reached C after a release'; END IF;
END $$;

-- Revoking A takes back their live claim.
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000e0');
SELECT sb_admin_set_auditor('00000000-0000-4000-8000-0000000000a0', 'revoked');
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000a0');
SELECT pg_temp.must_fail($$SELECT sb_review_material('00000000-0000-4000-8000-000000000103')$$, 'a revoked auditor reads material');
SELECT pg_temp.must_fail($$SELECT sb_apply_auditor('Please let me back in, I will be careful.', TRUE)$$, 'a revoked auditor re-applies');

-- ─── Research export honours the opt-out ─────────────────────────────────────
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000e0');
DO $$ DECLARE n INTEGER; BEGIN
  SELECT count(*) INTO n FROM sb_admin_profile_export() WHERE builder_type = 'startup_founder' AND product_category = 'ecommerce';
  IF n <> 0 THEN RAISE EXCEPTION 'an opted-out builder is in the research export'; END IF;
  SELECT count(*) INTO n FROM sb_admin_profile_export() WHERE builder_type = 'student_developer' AND product_category = 'edtech';
  IF n <> 1 THEN RAISE EXCEPTION 'the research export lost a builder who did not opt out'; END IF;
END $$;

-- ─── A paid review's record outlives the project ─────────────────────────────
RESET ROLE;
UPDATE sb_review_requests
   SET amount_kobo = 700000, currency = 'NGN', paid_at = NOW(),
       payment_reference = 'sbrev_0123456789abcdef0123456789abcdef'
 WHERE id = '00000000-0000-4000-8000-000000000101';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act_as('00000000-0000-4000-8000-0000000000b0');
DELETE FROM sb_projects WHERE id = '00000000-0000-4000-8000-0000000000f1';
RESET ROLE;
DO $$ DECLARE n INTEGER; BEGIN
  SELECT count(*) INTO n FROM sb_review_requests WHERE id = '00000000-0000-4000-8000-000000000101';
  IF n <> 0 THEN RAISE EXCEPTION 'the builder could not delete their project'; END IF;
  SELECT count(*) INTO n FROM sb_review_payment_records
   WHERE payment_reference = 'sbrev_0123456789abcdef0123456789abcdef' AND amount_kobo = 700000;
  IF n <> 1 THEN RAISE EXCEPTION 'the paid review left no payment record'; END IF;
END $$;

-- Nobody signed out can call any of it.
SET LOCAL ROLE anon;
SELECT pg_temp.must_fail($$SELECT * FROM sb_open_reviews()$$, 'anon lists reviews');
SELECT pg_temp.must_fail($$SELECT sb_apply_auditor('Signed out but trying anyway, sorry.', TRUE)$$, 'anon applies');
SELECT pg_temp.must_fail($$SELECT * FROM sb_review_requests$$, 'anon reads requests');
RESET ROLE;

SELECT 'all SecureBuild auditor checks passed' AS result;
ROLLBACK;
