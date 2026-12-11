-- ============================================================================
--  SecureBuild: hide the builder's site, repository and product name from the
--  student auditor.
--
--  The programme promises the auditor never learns which product they are
--  reviewing (20261208000000, NEVER_SHARED in auditorProgramme.js). But
--  sb_review_material() handed over each finding's evidence as the scanner
--  wrote it for the builder, and some of that evidence names the site:
--  tls.no_redirect says "http://<host>/ answered 200 …", tls.no_https and
--  tls.cert_invalid can carry the host, and scan.offsite_redirect gives the
--  address the home page sends visitors to. The threat-model notes the
--  builder typed may name the product too.
--
--  sb_review_material() now runs every evidence string and every threat-model
--  answer through sb_reviewer_redact(): the project's host (with and without
--  "www.", and its first label, so "ade-shop" from ade-shop.com.ng), its
--  verified host, its GitHub owner and repository name, and its name (as
--  typed, with hyphens or underscores for spaces, and squashed together)
--  become "[hidden]", ignoring case.
--  scan.offsite_redirect's evidence is dropped altogether, because the address
--  it names is a different one we cannot list. Terms shorter than four
--  characters are left alone, so a project called "App" does not blank out
--  every "app" in a file path. This is a best effort over what the builder
--  told us: a cookie or file named after a brand that is not the project's
--  name will still show, which is why the share option says so.
--
--  Nothing else changes: same checks on who may read, same sections.
--
--  Apply after 20261209010000_securebuild_launch_privacy.sql. Safe to re-run.
-- ============================================================================

-- The words that would identify this project, longest first.
CREATE OR REPLACE FUNCTION sb_reviewer_terms(p_url TEXT, p_verified_host TEXT, p_repo_url TEXT, p_name TEXT)
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(array_agg(t ORDER BY char_length(t) DESC, t), '{}')
    FROM (
      SELECT DISTINCT lower(btrim(t)) AS t
        FROM unnest(ARRAY[
          substring(p_url FROM '^[A-Za-z]+://([^/:?#]+)'),
          regexp_replace(substring(p_url FROM '^[A-Za-z]+://([^/:?#]+)'), '^www\.', '', 'i'),
          split_part(regexp_replace(substring(p_url FROM '^[A-Za-z]+://([^/:?#]+)'), '^www\.', '', 'i'), '.', 1),
          p_verified_host,
          regexp_replace(p_verified_host, '^www\.', '', 'i'),
          split_part(regexp_replace(p_verified_host, '^www\.', '', 'i'), '.', 1),
          substring(p_repo_url FROM '^https://github\.com/([^/]+)/'),
          regexp_replace(substring(p_repo_url FROM '^https://github\.com/[^/]+/([^/]+)'), '\.git$', '', 'i'),
          p_name,
          regexp_replace(btrim(p_name), '\s+', '-', 'g'),
          regexp_replace(btrim(p_name), '\s+', '_', 'g'),
          regexp_replace(p_name, '[^A-Za-z0-9]', '', 'g')
        ]) AS t
       WHERE t IS NOT NULL AND char_length(btrim(t)) >= 4
    ) terms;
$$;
REVOKE ALL ON FUNCTION sb_reviewer_terms(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- Replace every term in the text with "[hidden]", ignoring case. Each term is
-- matched literally: every character that is not a letter, digit or space is
-- escaped before it reaches the regular expression.
CREATE OR REPLACE FUNCTION sb_reviewer_redact(p_text TEXT, p_terms TEXT[])
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_out  TEXT := p_text;
  v_term TEXT;
BEGIN
  IF v_out IS NULL OR p_terms IS NULL THEN RETURN v_out; END IF;
  FOREACH v_term IN ARRAY p_terms LOOP
    v_out := regexp_replace(v_out, regexp_replace(v_term, '([^A-Za-z0-9 ])', '\\\1', 'g'), '[hidden]', 'gi');
  END LOOP;
  RETURN v_out;
END;
$$;
REVOKE ALL ON FUNCTION sb_reviewer_redact(TEXT, TEXT[]) FROM PUBLIC, anon, authenticated;

-- Same as 20261209000000, with evidence and threat-model answers redacted.
CREATE OR REPLACE FUNCTION sb_review_material(p_request UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r       sb_review_requests%ROWTYPE;
  p       sb_projects%ROWTYPE;
  v_scan  sb_scans%ROWTYPE;
  v_terms TEXT[];
  v_out   JSONB;
BEGIN
  SELECT * INTO r FROM sb_review_requests WHERE id = p_request;
  IF NOT FOUND OR r.auditor_id IS DISTINCT FROM auth.uid() OR NOT sb_claim_live(r.status, r.claimed_at) OR NOT sb_is_auditor() THEN
    RAISE EXCEPTION 'Unknown review.' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO p FROM sb_projects WHERE id = r.project_id;
  v_terms := sb_reviewer_terms(p.url, p.verified_host, p.repo_url, p.name);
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
            'check_type', f.check_type, 'status', f.status,
            'evidence_masked', CASE WHEN f.finding_key = 'scan.offsite_redirect' THEN NULL
                                    ELSE sb_reviewer_redact(f.evidence_masked, v_terms) END) ORDER BY f.id)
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
    v_out := v_out || jsonb_build_object('threat_model', COALESCE((
      SELECT jsonb_object_agg(e.key, CASE WHEN jsonb_typeof(e.value) = 'string'
                                          THEN to_jsonb(sb_reviewer_redact(e.value #>> '{}', v_terms))
                                          ELSE e.value END)
        FROM sb_wizard_progress w, jsonb_each(CASE WHEN jsonb_typeof(w.threat_model) = 'object'
                                                   THEN w.threat_model ELSE '{}'::JSONB END) e
       WHERE w.project_id = r.project_id), '{}'::JSONB));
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

NOTIFY pgrst, 'reload schema';
