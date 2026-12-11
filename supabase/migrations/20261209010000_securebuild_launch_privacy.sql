-- ============================================================================
--  SecureBuild launch privacy fixes (from docs/securebuild-legal-review.md).
--
--  1. Research opt-out. sb_profiles.research_opt_out lets a builder keep their
--     five "about you" answers out of the research export. The answers still
--     tailor SecureBuild for them; only sb_admin_profile_export() skips the
--     row. authenticated already has a table-wide grant on sb_profiles (its
--     own row, under RLS), so the new column needs no grant of its own.
--
--  2. Payment records outlive the account. sb_review_requests cascades when a
--     builder deletes a project or their account, which used to take the
--     record of a paid review with it. A BEFORE DELETE trigger now copies the
--     money facts of any paid request — reference, Paystack id, amount, dates,
--     the auditor's payout — into sb_review_payment_records, with no user,
--     project or review text, the same way Premium keeps an anonymous payment
--     record on deletion. Nobody but the service role and the SQL editor can
--     read it. The trigger is SECURITY DEFINER because the delete is usually a
--     builder's own, and builders have no access to that table.
--
--  Apply after 20261209000000_securebuild_review_check.sql. Safe to re-run.
-- ============================================================================

-- ─── 1. Research opt-out ─────────────────────────────────────────────────────
ALTER TABLE sb_profiles ADD COLUMN IF NOT EXISTS research_opt_out BOOLEAN NOT NULL DEFAULT FALSE;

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
  -- A builder who opted out is left out entirely, not just blanked.
  RETURN QUERY
    SELECT row_number() OVER (ORDER BY p.created_at, p.user_id),
           p.platform_found, p.builder_type, p.product_category,
           p.main_concern, p.prior_audit, p.created_at
      FROM sb_profiles p
     WHERE NOT p.research_opt_out
     ORDER BY p.created_at, p.user_id;
END;
$$;

REVOKE ALL ON FUNCTION sb_admin_profile_export() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sb_admin_profile_export() TO authenticated;

-- ─── 2. Anonymous payment records ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sb_review_payment_records (
  payment_reference       TEXT        PRIMARY KEY,
  provider_transaction_id TEXT,
  amount_kobo             INTEGER     NOT NULL CHECK (amount_kobo > 0),
  currency                TEXT        NOT NULL,
  paid_at                 TIMESTAMPTZ NOT NULL,
  status_at_removal       TEXT        NOT NULL,
  payout_kobo             INTEGER,
  paid_out_at             TIMESTAMPTZ,
  removed_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE sb_review_payment_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sb_review_payment_records FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION sb_keep_review_payment_record()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.paid_at IS NOT NULL AND OLD.payment_reference IS NOT NULL AND OLD.amount_kobo IS NOT NULL THEN
    INSERT INTO sb_review_payment_records
      (payment_reference, provider_transaction_id, amount_kobo, currency, paid_at,
       status_at_removal, payout_kobo, paid_out_at)
    VALUES
      (OLD.payment_reference, OLD.provider_transaction_id, OLD.amount_kobo, COALESCE(OLD.currency, 'NGN'), OLD.paid_at,
       OLD.status, OLD.payout_kobo, OLD.paid_out_at)
    ON CONFLICT (payment_reference) DO NOTHING;
  END IF;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION sb_keep_review_payment_record() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sb_review_requests_keep_payment ON sb_review_requests;
CREATE TRIGGER sb_review_requests_keep_payment
  BEFORE DELETE ON sb_review_requests
  FOR EACH ROW EXECUTE FUNCTION sb_keep_review_payment_record();

NOTIFY pgrst, 'reload schema';
