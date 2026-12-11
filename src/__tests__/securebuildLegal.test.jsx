// SecureBuild's legal wording: the Terms and Privacy Policy must describe what
// the product actually does (price, refunds, auditor pay, what is stored and
// shared), and never drift from the numbers the code uses. See
// docs/securebuild-legal-review.md for the review behind these.

import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Terms from '../pages/Terms';
import Privacy from '../pages/Privacy';
import { SECUREBUILD_REVIEW, formatNaira } from '../data/plans';
import {
  REVIEW_REFUND, REFUND_UNDELIVERED_DAYS, REFUND_COMPLAINT_DAYS, REVIEW_DISCLAIMER, auditorPayoutKobo,
} from '../data/securebuild/reviewTerms';
import { BADGE_CLAIM } from '../data/securebuild/badge';
import { AUDITOR_COMMITMENTS } from '../data/securebuild/auditorProgramme';
import { NDPA_ITEMS } from '../data/securebuild/ndpaChecklist';

const ROOT = resolve(__dirname, '../..');
const textOf = (Page) => render(<MemoryRouter><Page /></MemoryRouter>).container.textContent.replace(/\s+/g, ' ');

describe('Terms of Service — SecureBuild', () => {
  const terms = textOf(Terms);

  it('states the review price, the refund policy and the auditor pay from the same numbers the code uses', () => {
    if (SECUREBUILD_REVIEW.priceKobo) {
      expect(terms).toContain(`${formatNaira(SECUREBUILD_REVIEW.priceKobo)} per review`);
      expect(terms).toContain(formatNaira(auditorPayoutKobo(SECUREBUILD_REVIEW.priceKobo)));
    } else {
      // Free pilot (launch decision, 9 Dec 2026): no price, no pay, and the refund
      // terms shown as the ones that will apply once reviews are charged for.
      expect(terms).toContain('Free while the programme is in its pilot.');
      expect(terms).toContain('Pilot reviews are free, so there is nothing to refund.');
      expect(terms).toContain('Pilot reviews are unpaid.');
      expect(terms).not.toMatch(/₦\d[\d,]* per review/);
    }
    expect(terms).toContain(REVIEW_REFUND.replace(/\s+/g, ' '));
    expect(terms).toContain(REVIEW_DISCLAIMER);
  });

  it('never offers a "no refunds" term, which consumer law treats as void', () => {
    expect(terms).not.toMatch(/no[- ]refunds?\b|non-refundable|all sales are final/i);
  });

  it('keeps the rights the law does not let a business exclude', () => {
    expect(terms).toMatch(/Federal Competition and Consumer Protection Act 2018/);
    expect(terms).toMatch(/Nigeria Data Protection Act 2023/);
  });

  it('limits scanning to what the user owns or may test, and calls nothing a certification', () => {
    expect(terms).toMatch(/only a product you own, or one whose owner has given you written permission/);
    expect(terms).toContain(BADGE_CLAIM);
    expect(terms).toMatch(/not a penetration test, an audit, a certification or a promise that a product is secure/);
    expect(terms).toMatch(/general guidance, not legal advice/);
  });

  it('sets the auditor age, rules and employment status', () => {
    expect(terms).toMatch(/aged 18 or over/);
    expect(AUDITOR_COMMITMENTS).toContain('I am 18 or older.');
    expect(terms).toMatch(/never visit, scan, test, sign in to or try to access/);
    expect(terms).toMatch(/does not make you an Areté employee/);
  });
});

describe('the refund policy', () => {
  it('gives a full refund before pickup and when nothing is delivered, and a fix-or-refund for a review that is not as described', () => {
    expect(REVIEW_REFUND).toMatch(/Before a reviewer picks up your request, you can ask us to cancel it and refund you in full/);
    expect(REVIEW_REFUND).toContain(`within ${REFUND_UNDELIVERED_DAYS} days of paying, you can ask for a full refund`);
    expect(REVIEW_REFUND).toContain(`within ${REFUND_COMPLAINT_DAYS} days`);
    expect(REFUND_UNDELIVERED_DAYS).toBeGreaterThan(7);
  });
});

describe('Privacy Policy — SecureBuild', () => {
  const privacy = textOf(Privacy);

  it('describes what SecureBuild stores, sends and shares', () => {
    for (const phrase of [
      'SecureBuild (optional)',
      'exported under a random record number with no name, email or account ID',
      'never the secret',
      'OSV.dev',
      'GitHub',
      'expires after 10 minutes',
      'stay in your browser only',
      'Areté does not save your questions',
      'never your project’s name, website address, repository, code, notes or who you are',
      'leave them out of the research count at any time',
      'the payment record is kept for our accounts with only the reference, amount and dates, and no link to you',
    ]) expect(privacy, phrase).toContain(phrase);
  });

  it('names its lawful bases, transfers abroad, and the full set of rights with a route to the regulator', () => {
    expect(privacy).toMatch(/Why we use it/);
    expect(privacy).toMatch(/legitimate interests/);
    expect(privacy).toMatch(/outside Nigeria/);
    expect(privacy).toMatch(/restrict or object/);
    expect(privacy).toMatch(/portable format/);
    expect(privacy).toMatch(/Nigeria Data Protection Commission/);
  });
});

describe('the NDPA checklist on children', () => {
  it('does not claim the NDPA itself fixes the age at 18', () => {
    const item = NDPA_ITEMS.find((i) => i.key === 'children');
    expect(item.explain).not.toMatch(/The NDPA treats anyone under 18/);
    expect(item.explain).toMatch(/Child Rights Act 2003/);
  });
});

describe('the SecureBuild security log', () => {
  it('allows every action the server writes', () => {
    const migrations = readdirSync(join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
    let allowed = [];
    for (const f of migrations) {
      const sql = readFileSync(join(ROOT, 'supabase/migrations', f), 'utf8');
      const m = [...sql.matchAll(/action\s+IN\s*\(([^)]*)\)/g)].filter((x) => /'verify'/.test(x[1])).pop();
      if (m) allowed = [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
    }
    const written = new Set();
    for (const dir of ['api/_securebuild', 'api/_lib/securebuild']) {
      for (const f of readdirSync(join(ROOT, dir)).filter((n) => n.endsWith('.js'))) {
        const src = readFileSync(join(ROOT, dir, f), 'utf8');
        for (const m of src.matchAll(/audit\(svc, \{[^}]*action: '([a-z_]+)'/g)) written.add(m[1]);
      }
    }
    expect(written.size).toBeGreaterThan(0);
    for (const action of written) expect(allowed, action).toContain(action);
  });
});

describe('launch privacy migration (20261209010000)', () => {
  const sql = readFileSync(join(ROOT, 'supabase/migrations/20261209010000_securebuild_launch_privacy.sql'), 'utf8');

  it('leaves opted-out builders out of the research export entirely', () => {
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS research_opt_out BOOLEAN NOT NULL DEFAULT FALSE/);
    const fn = sql.slice(sql.indexOf('FUNCTION sb_admin_profile_export'), sql.indexOf('REVOKE ALL ON FUNCTION sb_admin_profile_export'));
    expect(fn).toMatch(/IF NOT is_admin\(\)/);
    expect(fn).toMatch(/WHERE NOT p\.research_opt_out/);
    expect(fn).not.toMatch(/user_id\s*,\s*$|p\.user_id,\s*p\.platform/m);
  });

  it('keeps a paid review\'s money facts on delete, with nothing that identifies the builder', () => {
    const table = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS sb_review_payment_records'), sql.indexOf('ALTER TABLE sb_review_payment_records'));
    expect(table).not.toMatch(/owner_id|user_id|project_id|auditor_id|review_body|review_summary|email/);
    expect(sql).toMatch(/REVOKE ALL ON sb_review_payment_records FROM PUBLIC, anon, authenticated/);
    expect(sql).toMatch(/BEFORE DELETE ON sb_review_requests\s+FOR EACH ROW EXECUTE FUNCTION sb_keep_review_payment_record\(\)/);
    expect(sql).toMatch(/IF OLD\.paid_at IS NOT NULL AND OLD\.payment_reference IS NOT NULL/);
    expect(sql).toMatch(/SECURITY DEFINER\s+SET search_path = public, pg_temp/);
    expect(sql.trimEnd()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});
