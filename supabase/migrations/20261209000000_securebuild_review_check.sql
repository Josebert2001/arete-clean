-- ============================================================================
--  SecureBuild: an admin reads each new auditor's first two reviews before
--  the builder sees them.
--
--  The room count behind an application is self-reported, and approval is a
--  judgement made before the student has written anything. So the first two
--  reviews an auditor submits are held ('held') with the text in held_summary
--  / held_body — columns the builder's column grant does not include, so a
--  held review cannot be read early. An admin then either publishes it to the
--  builder (sb_admin_publish_review) or sends it back with a note
--  (sb_admin_return_review); a returned review is a live claim again, the
--  draft and the note go back to the auditor, and the 7-day clock restarts.
--  From the third review on, submissions reach the builder at once. Until
--  then, a held review counts towards the two requests an auditor may hold,
--  so a new auditor cannot fill the queue with unchecked reviews.
--
--  Every path that hands a request to a different auditor (claim, release,
--  revoke, cancel) clears the draft and the note, so one auditor's words never
--  reach another.
--
--  Also lets the security log record review requests (sb_audit_events).
--
--  Apply after 20261208000000_securebuild_auditors.sql. Safe to re-run.
-- ============================================================================

ALTER TABLE sb_review_requests DROP CONSTRAINT IF EXISTS sb_review_requests_status_check;
ALTER TABLE sb_review_requests ADD CONSTRAINT sb_review_requests_status_check
  CHECK (status IN ('awaiting_payment', 'open', 'claimed', 'held', 'submitted', 'cancelled'));

-- The security log's action list (20261205000000) predates review requests,
-- so api/_securebuild/reviews.js's 'review_request' entry was refused and only
-- a console line said so. Widen the list; the old values stay valid.
ALTER TABLE sb_audit_events DROP CONSTRAINT IF EXISTS sb_audit_events_action_check;
ALTER TABLE sb_audit_events ADD CONSTRAINT sb_audit_events_action_check
  CHECK (action IN ('verify', 'scan', 'report', 'badge', 'upload_deleted', 'denied', 'review_request'));

ALTER TABLE sb_review_requests ADD COLUMN IF NOT EXISTS held_summary TEXT
  CHECK (held_summary IS NULL OR char_length(held_summary) <= 600);
ALTER TABLE sb_review_requests ADD COLUMN IF NOT EXISTS held_body TEXT
  CHECK (held_body IS NULL OR char_length(held_body) <= 8000);
ALTER TABLE sb_review_requests ADD COLUMN IF NOT EXISTS admin_note TEXT
  CHECK (admin_note IS NULL OR char_length(admin_note) <= 600);
-- No grant: the builder's column-level SELECT (20261208000000) lists its
-- columns by name, so these three stay unreadable to them.

-- A held review is still live: the builder cannot open a second request.
-- A second, wider index rather than replacing sb_review_requests_one_live, so
-- /admin can still see that 20261208000000 was applied; the two never disagree.
CREATE UNIQUE INDEX IF NOT EXISTS sb_review_requests_one_live_or_held
  ON sb_review_requests (project_id) WHERE status IN ('awaiting_payment', 'open', 'claimed', 'held');

-- ─── Auditors ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION sb_claim_review(p_request UUID)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid       UUID := auth.uid();
  r           sb_review_requests%ROWTYPE;
  v_published INTEGER;
  v_in_hand   INTEGER;
BEGIN
  IF NOT sb_is_auditor() THEN RAISE EXCEPTION 'Approved auditors only.' USING ERRCODE = '42501'; END IF;
  -- Until an admin has published two of their reviews, a review waiting for
  -- that check still counts as work in hand: a new auditor holds at most two
  -- requests (taken or waiting) at a time, so builders are not left queueing
  -- behind reviews nobody has checked yet.
  SELECT count(*) INTO v_published FROM sb_review_requests WHERE auditor_id = v_uid AND status = 'submitted';
  SELECT count(*) INTO v_in_hand FROM sb_review_requests
   WHERE auditor_id = v_uid
     AND (sb_claim_live(status, claimed_at) OR (status = 'held' AND v_published < 2));
  IF v_in_hand >= 2 THEN
    RAISE EXCEPTION 'Finish one of your two reviews (or wait for an admin to check them) before taking another.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO r FROM sb_review_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND OR r.owner_id = v_uid THEN RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002'; END IF;
  IF NOT (r.status = 'open' OR (r.status = 'claimed' AND NOT sb_claim_live(r.status, r.claimed_at))) THEN
    RAISE EXCEPTION 'Someone else is already reviewing this one.' USING ERRCODE = '22023';
  END IF;
  -- A lapsed claim may carry another auditor's draft: never hand it on.
  UPDATE sb_review_requests
     SET status = 'claimed', auditor_id = v_uid, claimed_at = NOW(),
         held_summary = NULL, held_body = NULL, admin_note = NULL
   WHERE id = p_request;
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
  UPDATE sb_review_requests
     SET status = 'open', auditor_id = NULL, claimed_at = NULL,
         held_summary = NULL, held_body = NULL, admin_note = NULL
   WHERE id = p_request AND auditor_id = auth.uid() AND status = 'claimed';
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002'; END IF;
  RETURN 'open';
END;
$$;
REVOKE ALL ON FUNCTION sb_release_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_release_review(UUID) TO authenticated;

-- Same material as before, plus — on a review an admin sent back — the
-- auditor's own draft and the admin's note.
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
  IF r.held_body IS NOT NULL OR r.admin_note IS NOT NULL THEN
    v_out := v_out || jsonb_build_object('draft', jsonb_build_object(
      'summary', r.held_summary, 'body', r.held_body, 'admin_note', r.admin_note));
  END IF;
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

-- An auditor's first 2 published reviews are held for an admin; after that
-- they go straight to the builder. Returns 'held' or 'submitted'.
CREATE OR REPLACE FUNCTION sb_submit_review(p_request UUID, p_summary TEXT, p_body TEXT)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid       UUID := auth.uid();
  v_published INTEGER;
BEGIN
  IF char_length(btrim(COALESCE(p_summary, ''))) NOT BETWEEN 20 AND 600
     OR char_length(btrim(COALESCE(p_body, ''))) NOT BETWEEN 200 AND 8000 THEN
    RAISE EXCEPTION 'Write a summary (20–600 characters) and a review (200–8,000 characters).' USING ERRCODE = '22023';
  END IF;
  SELECT count(*) INTO v_published FROM sb_review_requests WHERE auditor_id = v_uid AND status = 'submitted';
  IF v_published < 2 THEN
    UPDATE sb_review_requests
       SET status = 'held', submitted_at = NOW(), held_summary = btrim(p_summary), held_body = btrim(p_body), admin_note = NULL
     WHERE id = p_request AND auditor_id = v_uid AND sb_claim_live(status, claimed_at) AND sb_is_auditor();
    IF NOT FOUND THEN RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002'; END IF;
    RETURN 'held';
  END IF;
  UPDATE sb_review_requests
     SET status = 'submitted', submitted_at = NOW(), review_summary = btrim(p_summary), review_body = btrim(p_body),
         held_summary = NULL, held_body = NULL, admin_note = NULL
   WHERE id = p_request AND auditor_id = v_uid AND sb_claim_live(status, claimed_at) AND sb_is_auditor();
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002'; END IF;
  RETURN 'submitted';
END;
$$;
REVOKE ALL ON FUNCTION sb_submit_review(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_submit_review(UUID, TEXT, TEXT) TO authenticated;

-- The auditor's own record, now with held reviews and the admin's note.
DROP FUNCTION IF EXISTS sb_my_audits();
CREATE OR REPLACE FUNCTION sb_my_audits()
RETURNS TABLE (id UUID, status TEXT, live BOOLEAN, project_type TEXT, project_category TEXT,
               claimed_at TIMESTAMPTZ, submitted_at TIMESTAMPTZ, review_summary TEXT,
               payout_kobo INTEGER, paid_out_at TIMESTAMPTZ, admin_note TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT r.id, r.status, sb_claim_live(r.status, r.claimed_at), p.type, p.category,
         r.claimed_at, r.submitted_at, COALESCE(r.review_summary, r.held_summary), r.payout_kobo, r.paid_out_at,
         r.admin_note
    FROM sb_review_requests r JOIN sb_projects p ON p.id = r.project_id
   WHERE r.auditor_id = auth.uid() AND r.status IN ('claimed', 'held', 'submitted')
   ORDER BY COALESCE(r.submitted_at, r.claimed_at) DESC;
$$;
REVOKE ALL ON FUNCTION sb_my_audits() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_my_audits() TO authenticated;

-- ─── Admins ──────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION sb_admin_publish_review(p_request UUID)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  UPDATE sb_review_requests
     SET status = 'submitted', submitted_at = NOW(), review_summary = held_summary, review_body = held_body,
         held_summary = NULL, held_body = NULL, admin_note = NULL
   WHERE id = p_request AND status = 'held' AND held_body IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a review waiting for a check can be published.' USING ERRCODE = '22023'; END IF;
  RETURN 'submitted';
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_publish_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_publish_review(UUID) TO authenticated;

-- Back to the same auditor with a note: a live claim again, 7 fresh days.
CREATE OR REPLACE FUNCTION sb_admin_return_review(p_request UUID, p_note TEXT)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  IF char_length(btrim(COALESCE(p_note, ''))) NOT BETWEEN 10 AND 600 THEN
    RAISE EXCEPTION 'Tell the auditor what to change (10–600 characters).' USING ERRCODE = '22023';
  END IF;
  UPDATE sb_review_requests r
     SET status = 'claimed', claimed_at = NOW(), submitted_at = NULL, admin_note = btrim(p_note)
   WHERE r.id = p_request AND r.status = 'held'
     AND EXISTS (SELECT 1 FROM sb_auditors a WHERE a.user_id = r.auditor_id AND a.status = 'approved');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only a held review whose auditor is still approved can be sent back. Cancel it instead.' USING ERRCODE = '22023';
  END IF;
  RETURN 'claimed';
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_return_review(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_return_review(UUID, TEXT) TO authenticated;

-- Admin list: a held review's text appears in the review columns, so it can be read.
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
           r.claimed_at, r.submitted_at, COALESCE(r.review_summary, r.held_summary), COALESCE(r.review_body, r.held_body),
           r.payout_kobo, r.payout_note, r.paid_out_at, r.created_at
      FROM sb_review_requests r
      JOIN sb_projects p ON p.id = r.project_id
      LEFT JOIN auth.users o  ON o.id = r.owner_id
      LEFT JOIN auth.users au ON au.id = r.auditor_id
     ORDER BY (r.status = 'held') DESC, r.created_at DESC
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
  UPDATE sb_review_requests
     SET status = 'open', auditor_id = NULL, claimed_at = NULL, submitted_at = NULL,
         held_summary = NULL, held_body = NULL, admin_note = NULL
   WHERE id = p_request AND status IN ('claimed', 'held');
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a review in progress or waiting for a check can be released.' USING ERRCODE = '22023'; END IF;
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
  UPDATE sb_review_requests
     SET status = 'cancelled', auditor_id = NULL, claimed_at = NULL,
         held_summary = NULL, held_body = NULL, admin_note = NULL
   WHERE id = p_request AND status IN ('awaiting_payment', 'open', 'claimed', 'held');
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a live request can be cancelled.' USING ERRCODE = '22023'; END IF;
  RETURN 'cancelled';
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_cancel_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_cancel_review(UUID) TO authenticated;

-- Revoking takes back reviews in progress; a held review stays for an admin
-- to publish, release or cancel.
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
  IF p_status = 'revoked' THEN
    UPDATE sb_review_requests
       SET status = 'open', auditor_id = NULL, claimed_at = NULL,
           held_summary = NULL, held_body = NULL, admin_note = NULL
     WHERE auditor_id = p_user AND status = 'claimed';
  END IF;
  RETURN p_status;
END;
$$;
REVOKE ALL ON FUNCTION sb_admin_set_auditor(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_set_auditor(UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
