-- ============================================================================
--  SecureBuild Phase 3: the Student Auditor programme.
--
--  A builder asks for a human review; an approved Areté student reads ONLY
--  what the builder chose to share — the latest scan's findings, their own
--  checklist and audit answers, their NDPA answers — and writes a review.
--  The auditor never receives the project's name, live URL, repository or the
--  builder's identity, and nothing here lets them touch the builder's systems.
--
--  sb_auditors         one row per applicant: applied → approved | revoked,
--                      decided by an admin. The room count is read from the
--                      student's own progress (self-written, so it is a gate,
--                      not proof — the admin's approval is the real check).
--  sb_review_requests  one row per request. Created and paid for through the
--                      server (api/securebuild/reviews, service role), because
--                      only the server knows the price (src/data/plans.js).
--                      Builders read their own rows, minus auditor and payout
--                      columns; everything else goes through the functions below.
--
--  Money: Areté collects through the existing Paystack account and pays the
--  auditor by hand; an admin records each payout here. While the price in
--  plans.js is unset, requests are free and go straight to 'open'.
--
--  Apply after 20261205000000_securebuild.sql and 20261206000000. Needs
--  is_admin() (20260924000000). Safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS sb_auditors (
  user_id      UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  status       TEXT        NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'approved', 'revoked')),
  rooms_solved SMALLINT    NOT NULL CHECK (rooms_solved BETWEEN 0 AND 100),
  motivation   TEXT        NOT NULL CHECK (char_length(btrim(motivation)) BETWEEN 20 AND 1000),
  agreed_at    TIMESTAMPTZ NOT NULL,
  applied_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at   TIMESTAMPTZ,
  decided_by   UUID        REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sb_review_requests (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        UUID        NOT NULL REFERENCES sb_projects(id) ON DELETE CASCADE,
  owner_id          UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status            TEXT        NOT NULL CHECK (status IN ('awaiting_payment', 'open', 'claimed', 'submitted', 'cancelled')),
  share_scan        BOOLEAN     NOT NULL DEFAULT TRUE,
  share_checklists  BOOLEAN     NOT NULL DEFAULT TRUE,
  share_audit       BOOLEAN     NOT NULL DEFAULT TRUE,
  share_ndpa        BOOLEAN     NOT NULL DEFAULT TRUE,
  consented_at      TIMESTAMPTZ NOT NULL,
  -- Payment (NULL amount = free pilot review).
  amount_kobo       INTEGER     CHECK (amount_kobo IS NULL OR amount_kobo > 0),
  currency          TEXT        CHECK (currency IS NULL OR currency = 'NGN'),
  payment_reference TEXT        UNIQUE CHECK (payment_reference IS NULL OR payment_reference ~ '^sbrev_[a-f0-9]{32}$'),
  paid_at           TIMESTAMPTZ,
  provider_transaction_id TEXT,
  -- The review.
  auditor_id        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_at        TIMESTAMPTZ,
  submitted_at      TIMESTAMPTZ,
  review_summary    TEXT        CHECK (review_summary IS NULL OR char_length(review_summary) <= 600),
  review_body       TEXT        CHECK (review_body IS NULL OR char_length(review_body) <= 8000),
  -- Manual payout to the auditor, recorded by an admin.
  payout_kobo       INTEGER     CHECK (payout_kobo IS NULL OR payout_kobo >= 0),
  payout_note       TEXT        CHECK (payout_note IS NULL OR char_length(payout_note) <= 300),
  paid_out_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sb_review_requests_shares_something CHECK (share_scan OR share_checklists OR share_audit OR share_ndpa)
);

-- One live request per project.
CREATE UNIQUE INDEX IF NOT EXISTS sb_review_requests_one_live
  ON sb_review_requests (project_id) WHERE status IN ('awaiting_payment', 'open', 'claimed');
CREATE INDEX IF NOT EXISTS sb_review_requests_status_idx ON sb_review_requests (status, created_at);
CREATE INDEX IF NOT EXISTS sb_review_requests_auditor_idx ON sb_review_requests (auditor_id);

ALTER TABLE sb_auditors        ENABLE ROW LEVEL SECURITY;
ALTER TABLE sb_review_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON sb_auditors, sb_review_requests FROM anon, authenticated;
GRANT SELECT ON sb_auditors TO authenticated;
-- A builder sees their request and the review, never who wrote it or what they were paid.
GRANT SELECT (id, project_id, status, share_scan, share_checklists, share_audit, share_ndpa,
              consented_at, amount_kobo, currency, payment_reference, paid_at,
              claimed_at, submitted_at, review_summary, review_body, created_at)
  ON sb_review_requests TO authenticated;

DROP POLICY IF EXISTS "sb_auditors_own" ON sb_auditors;
CREATE POLICY "sb_auditors_own" ON sb_auditors
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "sb_review_requests_owner" ON sb_review_requests;
CREATE POLICY "sb_review_requests_owner" ON sb_review_requests
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

-- ─── Helpers ─────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION sb_is_auditor()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM sb_auditors WHERE user_id = auth.uid() AND status = 'approved');
$$;
REVOKE ALL ON FUNCTION sb_is_auditor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_is_auditor() TO authenticated;

-- Security rooms the caller has solved, from their own synced progress.
CREATE OR REPLACE FUNCTION sb_rooms_solved(p_user UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE((
    SELECT count(DISTINCT m)::INTEGER
      FROM user_progress up,
           LATERAL jsonb_array_elements_text(
             CASE WHEN jsonb_typeof(up.progress -> 'completedModules') = 'array'
                  THEN up.progress -> 'completedModules' ELSE '[]'::JSONB END) AS m
     WHERE up.user_id = p_user AND up.storage_key = 'security-progress-v1' AND m LIKE 'sec-%'
  ), 0);
$$;
REVOKE ALL ON FUNCTION sb_rooms_solved(UUID) FROM PUBLIC, anon, authenticated;

-- A claim lapses after 7 days without a submitted review; the request is then
-- claimable again and the lapsed auditor loses access to its material.
CREATE OR REPLACE FUNCTION sb_claim_live(p_status TEXT, p_claimed_at TIMESTAMPTZ)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT p_status = 'claimed' AND p_claimed_at > NOW() - INTERVAL '7 days';
$$;

-- ─── Students ────────────────────────────────────────────────────────────────

-- Apply (or re-apply after a refusal). Needs 12 solved Security rooms and the
-- five commitments ticked in the app. A revoked auditor cannot re-apply alone.
CREATE OR REPLACE FUNCTION sb_apply_auditor(p_motivation TEXT, p_agreed BOOLEAN)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid   UUID := auth.uid();
  v_rooms INTEGER;
  v_prev  TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '42501'; END IF;
  IF p_agreed IS NOT TRUE THEN RAISE EXCEPTION 'Tick every commitment to apply.' USING ERRCODE = '22023'; END IF;
  IF char_length(btrim(COALESCE(p_motivation, ''))) NOT BETWEEN 20 AND 1000 THEN
    RAISE EXCEPTION 'Write 20 to 1,000 characters about why you want to review.' USING ERRCODE = '22023';
  END IF;
  SELECT status INTO v_prev FROM sb_auditors WHERE user_id = v_uid;
  IF v_prev = 'approved' THEN RETURN 'approved'; END IF;
  IF v_prev = 'revoked' THEN RAISE EXCEPTION 'Your auditor access was withdrawn. Contact an admin.' USING ERRCODE = '42501'; END IF;
  v_rooms := sb_rooms_solved(v_uid);
  IF v_rooms < 12 THEN
    RAISE EXCEPTION 'Solve at least 12 Security rooms first (you have %).', v_rooms USING ERRCODE = '22023';
  END IF;
  INSERT INTO sb_auditors (user_id, status, rooms_solved, motivation, agreed_at)
  VALUES (v_uid, 'applied', v_rooms, btrim(p_motivation), NOW())
  ON CONFLICT (user_id) DO UPDATE
    SET rooms_solved = EXCLUDED.rooms_solved, motivation = EXCLUDED.motivation,
        agreed_at = EXCLUDED.agreed_at, applied_at = NOW();
  RETURN 'applied';
END;
$$;
REVOKE ALL ON FUNCTION sb_apply_auditor(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_apply_auditor(TEXT, BOOLEAN) TO authenticated;

-- Requests waiting for a reviewer: what kind of product and what was shared.
CREATE OR REPLACE FUNCTION sb_open_reviews()
RETURNS TABLE (id UUID, project_type TEXT, project_category TEXT, share_scan BOOLEAN,
               share_checklists BOOLEAN, share_audit BOOLEAN, share_ndpa BOOLEAN,
               paid BOOLEAN, created_at TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT sb_is_auditor() THEN RAISE EXCEPTION 'Approved auditors only.' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT r.id, p.type, p.category, r.share_scan, r.share_checklists, r.share_audit, r.share_ndpa,
           r.amount_kobo IS NOT NULL, r.created_at
      FROM sb_review_requests r
      JOIN sb_projects p ON p.id = r.project_id
     WHERE (r.status = 'open' OR (r.status = 'claimed' AND NOT sb_claim_live(r.status, r.claimed_at)))
       AND r.owner_id <> auth.uid()
     ORDER BY r.created_at
     LIMIT 50;
END;
$$;
REVOKE ALL ON FUNCTION sb_open_reviews() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_open_reviews() TO authenticated;

CREATE OR REPLACE FUNCTION sb_claim_review(p_request UUID)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  r     sb_review_requests%ROWTYPE;
BEGIN
  IF NOT sb_is_auditor() THEN RAISE EXCEPTION 'Approved auditors only.' USING ERRCODE = '42501'; END IF;
  IF (SELECT count(*) FROM sb_review_requests
       WHERE auditor_id = v_uid AND sb_claim_live(status, claimed_at)) >= 2 THEN
    RAISE EXCEPTION 'Finish one of your two reviews before taking another.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO r FROM sb_review_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND OR r.owner_id = v_uid THEN RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002'; END IF;
  IF NOT (r.status = 'open' OR (r.status = 'claimed' AND NOT sb_claim_live(r.status, r.claimed_at))) THEN
    RAISE EXCEPTION 'Someone else is already reviewing this one.' USING ERRCODE = '22023';
  END IF;
  UPDATE sb_review_requests SET status = 'claimed', auditor_id = v_uid, claimed_at = NOW() WHERE id = p_request;
  RETURN 'claimed';
END;
$$;
REVOKE ALL ON FUNCTION sb_claim_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_claim_review(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION sb_release_review(p_request UUID)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE sb_review_requests SET status = 'open', auditor_id = NULL, claimed_at = NULL
   WHERE id = p_request AND auditor_id = auth.uid() AND status = 'claimed';
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002'; END IF;
  RETURN 'open';
END;
$$;
REVOKE ALL ON FUNCTION sb_release_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_release_review(UUID) TO authenticated;

-- The shared material, for the auditor holding a live claim only. No project
-- name, URL, repository, notes or builder identity — kind of product, then
-- exactly the parts the builder ticked.
CREATE OR REPLACE FUNCTION sb_review_material(p_request UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r      sb_review_requests%ROWTYPE;
  p      sb_projects%ROWTYPE;
  v_scan sb_scans%ROWTYPE;
  v_out    JSONB;
BEGIN
  SELECT * INTO r FROM sb_review_requests WHERE id = p_request;
  IF NOT FOUND OR r.auditor_id IS DISTINCT FROM auth.uid() OR NOT sb_claim_live(r.status, r.claimed_at) OR NOT sb_is_auditor() THEN
    RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO p FROM sb_projects WHERE id = r.project_id;
  v_out := jsonb_build_object(
    'request', jsonb_build_object('id', r.id, 'claimed_at', r.claimed_at, 'created_at', r.created_at,
      'share_scan', r.share_scan, 'share_checklists', r.share_checklists, 'share_audit', r.share_audit, 'share_ndpa', r.share_ndpa),
    'project', jsonb_build_object('type', p.type, 'category', p.category));
  IF r.share_scan THEN
    SELECT * INTO v_scan FROM sb_scans WHERE project_id = r.project_id AND status = 'done'
     ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN
      v_out := v_out || jsonb_build_object('scan', jsonb_build_object(
        'score', v_scan.score, 'grade', v_scan.grade, 'sources', to_jsonb(v_scan.sources), 'finished_at', v_scan.finished_at,
        'findings', COALESCE((SELECT jsonb_agg(jsonb_build_object('finding_key', f.finding_key, 'severity', f.severity,
            'check_type', f.check_type, 'status', f.status, 'evidence_masked', f.evidence_masked) ORDER BY f.id)
          FROM sb_findings f WHERE f.scan_id = v_scan.id), '[]'::JSONB)));
    END IF;
  END IF;
  IF r.share_checklists OR r.share_audit THEN
    v_out := v_out || jsonb_build_object('answers', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'checklist', a.checklist, 'item_key', a.item_key, 'answer', a.answer) ORDER BY a.checklist, a.item_key)
      FROM sb_checklist_answers a
      WHERE a.project_id = r.project_id
        AND ((r.share_checklists AND a.checklist IN ('payments', 'iot')) OR (r.share_audit AND a.checklist = 'wizard'))), '[]'::JSONB));
  END IF;
  IF r.share_audit THEN
    v_out := v_out || jsonb_build_object('threat_model',
      COALESCE((SELECT w.threat_model FROM sb_wizard_progress w WHERE w.project_id = r.project_id), '{}'::JSONB));
  END IF;
  IF r.share_ndpa THEN
    v_out := v_out || jsonb_build_object('ndpa', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'item_key', n.item_key, 'answer', n.answer) ORDER BY n.item_key)
      FROM sb_ndpa_responses n WHERE n.project_id = r.project_id), '[]'::JSONB));
  END IF;
  RETURN v_out;
END;
$$;
REVOKE ALL ON FUNCTION sb_review_material(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_review_material(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION sb_submit_review(p_request UUID, p_summary TEXT, p_body TEXT)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF char_length(btrim(COALESCE(p_summary, ''))) NOT BETWEEN 20 AND 600
     OR char_length(btrim(COALESCE(p_body, ''))) NOT BETWEEN 200 AND 8000 THEN
    RAISE EXCEPTION 'Write a summary (20–600 characters) and a review (200–8,000 characters).' USING ERRCODE = '22023';
  END IF;
  UPDATE sb_review_requests
     SET status = 'submitted', submitted_at = NOW(), review_summary = btrim(p_summary), review_body = btrim(p_body)
   WHERE id = p_request AND auditor_id = auth.uid() AND sb_claim_live(status, claimed_at) AND sb_is_auditor();
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002'; END IF;
  RETURN 'submitted';
END;
$$;
REVOKE ALL ON FUNCTION sb_submit_review(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_submit_review(UUID, TEXT, TEXT) TO authenticated;

-- The auditor's own record: what they took, submitted and were paid.
CREATE OR REPLACE FUNCTION sb_my_audits()
RETURNS TABLE (id UUID, status TEXT, live BOOLEAN, project_type TEXT, project_category TEXT,
               claimed_at TIMESTAMPTZ, submitted_at TIMESTAMPTZ, review_summary TEXT,
               payout_kobo INTEGER, paid_out_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT r.id, r.status, sb_claim_live(r.status, r.claimed_at), p.type, p.category,
         r.claimed_at, r.submitted_at, r.review_summary, r.payout_kobo, r.paid_out_at
    FROM sb_review_requests r JOIN sb_projects p ON p.id = r.project_id
   WHERE r.auditor_id = auth.uid() AND r.status IN ('claimed', 'submitted')
   ORDER BY COALESCE(r.submitted_at, r.claimed_at) DESC;
$$;
REVOKE ALL ON FUNCTION sb_my_audits() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_my_audits() TO authenticated;

-- ─── Builders ────────────────────────────────────────────────────────────────

-- Cancel before anyone has started. A paid request is cancelled by an admin,
-- who refunds it by hand.
CREATE OR REPLACE FUNCTION sb_cancel_review(p_request UUID)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE sb_review_requests SET status = 'cancelled'
   WHERE id = p_request AND owner_id = auth.uid()
     AND (status = 'awaiting_payment' OR (status = 'open' AND paid_at IS NULL));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This request cannot be cancelled here. If you paid, contact us for a refund.' USING ERRCODE = '22023';
  END IF;
  RETURN 'cancelled';
END;
$$;
REVOKE ALL ON FUNCTION sb_cancel_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_cancel_review(UUID) TO authenticated;

-- ─── Admins ──────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION sb_admin_auditors()
RETURNS TABLE (user_id UUID, full_name TEXT, email TEXT, status TEXT, rooms_solved SMALLINT,
               rooms_now INTEGER, motivation TEXT, applied_at TIMESTAMPTZ, decided_at TIMESTAMPTZ,
               reviews_submitted BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT a.user_id, pr.full_name, u.email::TEXT, a.status, a.rooms_solved, sb_rooms_solved(a.user_id),
           a.motivation, a.applied_at, a.decided_at,
           (SELECT count(*) FROM sb_review_requests r WHERE r.auditor_id = a.user_id AND r.status = 'submitted')
      FROM sb_auditors a
      LEFT JOIN profiles pr ON pr.id = a.user_id
      LEFT JOIN auth.users u ON u.id = a.user_id
     ORDER BY (a.status = 'applied') DESC, a.applied_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_auditors() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_auditors() TO authenticated;

CREATE OR REPLACE FUNCTION sb_admin_set_auditor(p_user UUID, p_status TEXT)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  IF p_status NOT IN ('approved', 'revoked') THEN RAISE EXCEPTION 'Approve or revoke.' USING ERRCODE = '22023'; END IF;
  UPDATE sb_auditors SET status = p_status, decided_at = NOW(), decided_by = auth.uid() WHERE user_id = p_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such application.' USING ERRCODE = 'P0002'; END IF;
  -- Revoking takes back any review in progress.
  IF p_status = 'revoked' THEN
    UPDATE sb_review_requests SET status = 'open', auditor_id = NULL, claimed_at = NULL
     WHERE auditor_id = p_user AND status = 'claimed';
  END IF;
  RETURN p_status;
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_set_auditor(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_set_auditor(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION sb_admin_reviews()
RETURNS TABLE (id UUID, status TEXT, project_name TEXT, project_type TEXT, owner_email TEXT,
               auditor_email TEXT, amount_kobo INTEGER, paid_at TIMESTAMPTZ, claimed_at TIMESTAMPTZ,
               submitted_at TIMESTAMPTZ, review_summary TEXT, review_body TEXT, payout_kobo INTEGER,
               payout_note TEXT, paid_out_at TIMESTAMPTZ, created_at TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT r.id, r.status, p.name, p.type, o.email::TEXT, au.email::TEXT, r.amount_kobo, r.paid_at,
           r.claimed_at, r.submitted_at, r.review_summary, r.review_body, r.payout_kobo, r.payout_note,
           r.paid_out_at, r.created_at
      FROM sb_review_requests r
      JOIN sb_projects p ON p.id = r.project_id
      LEFT JOIN auth.users o  ON o.id = r.owner_id
      LEFT JOIN auth.users au ON au.id = r.auditor_id
     ORDER BY r.created_at DESC
     LIMIT 200;
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_reviews() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_reviews() TO authenticated;

CREATE OR REPLACE FUNCTION sb_admin_release_review(p_request UUID)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  UPDATE sb_review_requests SET status = 'open', auditor_id = NULL, claimed_at = NULL
   WHERE id = p_request AND status = 'claimed';
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a review in progress can be released.' USING ERRCODE = '22023'; END IF;
  RETURN 'open';
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_release_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_release_review(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION sb_admin_cancel_review(p_request UUID)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  UPDATE sb_review_requests SET status = 'cancelled', auditor_id = NULL, claimed_at = NULL
   WHERE id = p_request AND status IN ('awaiting_payment', 'open', 'claimed');
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a live request can be cancelled.' USING ERRCODE = '22023'; END IF;
  RETURN 'cancelled';
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_cancel_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_cancel_review(UUID) TO authenticated;

-- The money moves outside the app (bank transfer); this records that it did.
CREATE OR REPLACE FUNCTION sb_admin_record_payout(p_request UUID, p_amount_kobo INTEGER, p_note TEXT)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  IF p_amount_kobo IS NULL OR p_amount_kobo < 0 THEN RAISE EXCEPTION 'Enter the amount paid.' USING ERRCODE = '22023'; END IF;
  UPDATE sb_review_requests
     SET payout_kobo = p_amount_kobo, payout_note = NULLIF(btrim(COALESCE(p_note, '')), ''), paid_out_at = NOW()
   WHERE id = p_request AND status = 'submitted' AND auditor_id IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a submitted review can be paid out.' USING ERRCODE = '22023'; END IF;
  RETURN 'recorded';
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_record_payout(UUID, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_record_payout(UUID, INTEGER, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
