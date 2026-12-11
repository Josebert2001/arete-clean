// SecureBuild Student Auditor programme: the shared rules, the review request
// endpoint, paying for a review, the webhook route, and the three screens.
// The failures that matter: an auditor seeing more than the builder shared, a
// review charged while no price is set, one builder settling another's
// payment, an underpayment opening a request, and the wording overclaiming.

import crypto from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const USER = '11111111-1111-4111-8111-111111111111';
const PROJECT = '22222222-2222-4222-8222-222222222222';
const REQUEST = '33333333-3333-4333-8333-333333333333';
const REF = `sbrev_${'b'.repeat(32)}`;

const mocks = vi.hoisted(() => ({
  price: null,
  svc: null,
  project: null,
  capture: vi.fn(),
  callSecureBuild: vi.fn(),
  sbRpc: vi.fn(),
  home: null,
  requests: null,
}));

vi.mock('../data/plans.js', async (orig) => {
  const real = await orig();
  return { ...real, SECUREBUILD_REVIEW: { id: 'sb_review', name: 'test', get priceKobo() { return mocks.price; }, auditorShare: 0.6, currency: 'NGN' } };
});
vi.mock('../../api/_lib/serviceRole.js', () => ({
  serviceRoleConfigured: () => Boolean(mocks.svc),
  serviceRoleClient: () => mocks.svc,
}));
vi.mock('../../api/_lib/sentry.js', () => ({ captureApiError: mocks.capture }));
vi.mock('../../api/_lib/supabase.js', () => ({
  getStudentFromRequest: async () => ({
    user: { id: USER, email: 'builder@example.com' },
    db: { from: () => { const b = { select: () => b, eq: () => b, maybeSingle: async () => ({ data: mocks.project, error: null }) }; return b; } },
  }),
}));
vi.mock('../../api/_lib/request-policy.js', () => ({
  applyApiHeaders: () => {},
  enforceRateLimit: () => ({ allowed: true, limit: 10, remaining: 9, resetAt: Date.now() + 1000 }),
  setRateLimitHeaders: () => {},
  logRequest: () => {},
  denyIfUserRateLimited: async () => false,
}));
vi.mock('../components/securebuild/useSecureBuild', () => ({
  callSecureBuild: mocks.callSecureBuild,
  isNotSetUp: () => false,
}));
vi.mock('../components/securebuild/useAuditorProgramme', () => ({
  sbRpc: mocks.sbRpc,
  useAuditorHome: () => mocks.home,
  useReviewRequests: () => mocks.requests,
}));

const programme = await import('../data/securebuild/auditorProgramme.js');
const {
  AUDITOR_MIN_ROOMS, CLAIM_DAYS, MAX_LIVE_CLAIMS, SUMMARY_MIN, SUMMARY_MAX, BODY_MIN, BODY_MAX, MOTIVATION_MIN, MOTIVATION_MAX,
  AUDITOR_COMMITMENTS, SHARE_OPTIONS, NEVER_SHARED, REVIEW_DISCLAIMER, REVIEW_TEMPLATE,
  reviewPrice, cleanShares, sharesSomething, materialSections, auditorError,
  HELD_FIRST_REVIEWS, RETURN_NOTE_MIN, RETURN_NOTE_MAX, STATUS_LABEL, auditorPayoutKobo, auditorSharePercent,
} = programme;
const { PAYMENT_ITEMS } = await import('../data/securebuild/paymentChecks.js');
const { NDPA_ITEMS } = await import('../data/securebuild/ndpaChecklist.js');
const { THREAT_QUESTIONS, WIZARD_ITEMS } = await import('../data/securebuild/auditWizard.js');
const { FINDINGS } = await import('../data/securebuild/findings.js');
const { default: reviews } = await import('../../api/_securebuild/reviews.js');
const { settleReviewPayment, REVIEW_REFERENCE_PATTERN, newReviewReference, reviewCallbackUrl } = await import('../../api/_lib/securebuild/reviewPayments.js');
const { default: webhook } = await import('../../api/paystack-webhook.js');
const { default: ReviewRequestPanel } = await import('../components/securebuild/ReviewRequestPanel.jsx');
const { default: SecureBuildAuditors } = await import('../pages/securebuild/SecureBuildAuditors.jsx');
const { default: SecureBuildReviewWorkspace } = await import('../pages/securebuild/SecureBuildReviewWorkspace.jsx');
const { default: AuditorAdminPanel } = await import('../components/securebuild/AuditorAdminPanel.jsx');

const SQL = readFileSync(resolve(__dirname, '../../supabase/migrations/20261208000000_securebuild_auditors.sql'), 'utf8');
const SQL_CHECK = readFileSync(resolve(__dirname, '../../supabase/migrations/20261209000000_securebuild_review_check.sql'), 'utf8');
const SECRET = 'sk_test_secret';

// Chainable supabase-js stand-in: every filter returns the builder; awaiting
// it, single() or maybeSingle() resolves to `result`. Records every call.
function query(result, log) {
  const builder = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'then') return (ok, bad) => Promise.resolve(result).then(ok, bad);
      if (prop === 'single' || prop === 'maybeSingle') return () => Promise.resolve(result);
      return (...args) => { log.push([prop, ...args]); return builder; };
    },
  });
  return builder;
}
function serviceDb(tables = {}) {
  const log = [];
  return {
    log,
    from: vi.fn((name) => {
      const queue = tables[name] || [];
      log.push(['from', name]);
      return query(queue.length ? queue.shift() : { data: null, error: null }, log);
    }),
  };
}
const calls = (db, prop) => db.log.filter(([p]) => p === prop).map(([, ...args]) => args);

function response() {
  return {
    code: 200, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; return this; },
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { return this; },
  };
}
const post = async (body) => { const r = response(); await reviews({ method: 'POST', body, headers: {} }, r); return r; };
const paystackOk = (data) => ({ ok: true, status: 200, json: async () => ({ status: true, data }) });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.price = null;
  mocks.svc = serviceDb();
  mocks.project = { id: PROJECT, owner_id: USER, name: 'KoboPay', type: 'web_app', category: 'fintech' };
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  delete process.env.PAYSTACK_SECRET_KEY;
});

// ── Rules ───────────────────────────────────────────────────────────────────
describe('programme rules', () => {
  it('match the numbers the database enforces', () => {
    expect(SQL).toContain(`IF v_rooms < ${AUDITOR_MIN_ROOMS} THEN`);
    expect(SQL).toContain(`INTERVAL '${CLAIM_DAYS} days'`);
    expect(SQL).toMatch(new RegExp(`sb_claim_live\\(status, claimed_at\\)\\) >= ${MAX_LIVE_CLAIMS} THEN`));
    expect(SQL).toContain(`BETWEEN ${MOTIVATION_MIN} AND ${MOTIVATION_MAX}`);
    expect(SQL).toContain(`BETWEEN ${SUMMARY_MIN} AND ${SUMMARY_MAX}`);
    expect(SQL).toContain(`BETWEEN ${BODY_MIN} AND ${BODY_MAX}`);
    for (const { key } of SHARE_OPTIONS) expect(SQL).toMatch(new RegExp(`\\n  ${key} +BOOLEAN +NOT NULL`));
  });

  it('gives an auditor the product kind only, never its name, address or repository', () => {
    const fn = SQL.slice(SQL.indexOf('FUNCTION sb_review_material'), SQL.indexOf('REVOKE ALL ON FUNCTION sb_review_material'));
    expect(fn).toContain("'project', jsonb_build_object('type', p.type, 'category', p.category)");
    expect(fn).not.toMatch(/p\.(name|url|repo_url|owner_id|verified_host)/);
    expect(fn).not.toMatch(/\bnotes?\b/);
    expect(fn).toContain('r.auditor_id IS DISTINCT FROM auth.uid()');
  });

  it('hides who reviewed and what they were paid from the builder', () => {
    const grant = SQL.slice(SQL.indexOf('GRANT SELECT (id, project_id'), SQL.indexOf('ON sb_review_requests TO authenticated'));
    expect(grant).not.toMatch(/auditor_id|payout/);
  });

  it('never lets a student call their product secure, certified or passed', () => {
    const words = [REVIEW_DISCLAIMER, REVIEW_TEMPLATE, NEVER_SHARED, ...SHARE_OPTIONS.map((o) => `${o.label} ${o.hint}`)].join(' ');
    expect(words).not.toMatch(/\b(is|are|now) (secure|certified)\b/i);
    expect(REVIEW_DISCLAIMER).toMatch(/not a penetration test/);
    expect(REVIEW_DISCLAIMER).toMatch(/has not looked at your live product/);
    expect(AUDITOR_COMMITMENTS.join(' ')).toMatch(/never visit, scan, test, sign in/);
    expect(AUDITOR_COMMITMENTS.join(' ')).toMatch(/never call a product “secure”, “certified” or “passed”/);
  });

  it('is a free pilot until a price is set', () => {
    expect(reviewPrice()).toEqual({ priceKobo: null, currency: 'NGN', free: true });
    mocks.price = 0;
    expect(reviewPrice().free).toBe(true);
    mocks.price = 500000;
    expect(reviewPrice()).toEqual({ priceKobo: 500000, currency: 'NGN', free: false });
  });

  it('owes the auditor their share of what the builder actually paid, rounded to the naira', () => {
    expect(auditorPayoutKobo(700000)).toBe(420000);
    expect(auditorPayoutKobo(500050)).toBe(300000);
    expect(auditorPayoutKobo(null)).toBeNull();
    expect(auditorPayoutKobo(0)).toBeNull();
    expect(auditorPayoutKobo(1.5)).toBeNull();
    expect(auditorSharePercent()).toBe(60);
  });

  it('accepts only real share flags, and only literal true', () => {
    expect(cleanShares({ share_scan: true, share_ndpa: 'yes', owner_id: true })).toEqual({
      share_scan: true, share_checklists: false, share_audit: false, share_ndpa: false,
    });
    expect(sharesSomething(cleanShares(null))).toBe(false);
    expect(sharesSomething({ share_audit: true })).toBe(true);
  });

  it('turns database errors into words a person can act on', () => {
    expect(auditorError({ code: 'PGRST202' })).toMatch(/not set up/);
    expect(auditorError({ code: '22023', message: 'Solve at least 12 Security rooms first (you have 3).' })).toMatch(/you have 3/);
    expect(auditorError({ code: '23505', message: 'duplicate key value violates unique constraint "x"' })).toBe('Something went wrong. Please try again.');
    expect(auditorError(null)).toBe('');
  });
});

describe('materialSections', () => {
  const findingKey = Object.keys(FINDINGS)[0];
  const material = {
    project: { type: 'web_app', category: 'fintech' },
    scan: { grade: 'B', score: 84, findings: [{ finding_key: findingKey, severity: 'high', status: 'accepted', evidence_masked: 'sk_live_••••' }] },
    answers: [
      { checklist: 'payments', item_key: PAYMENT_ITEMS[0].key, answer: 'no' },
      { checklist: 'wizard', item_key: WIZARD_ITEMS[0].key, answer: 'not_sure' },
    ],
    threat_model: { [THREAT_QUESTIONS[0].key]: 'Phone numbers and BVN', unknown: 'ignored' },
    ndpa: [{ item_key: NDPA_ITEMS[0].key, answer: 'yes' }],
  };

  it('labels every shared answer from the catalogues', () => {
    const s = materialSections(material);
    expect(s.map((x) => x.key)).toEqual(['scan', 'payments', 'wizard', 'threat', 'ndpa']);
    expect(s[0].title).toBe('Latest scan · grade B (84/100)');
    expect(s[0].rows[0]).toEqual({ label: FINDINGS[findingKey].title, value: 'high · marked accepted', detail: 'sk_live_••••' });
    expect(s[1].rows[0]).toMatchObject({ label: PAYMENT_ITEMS[0].title, value: 'No' });
    expect(s[2].rows[0].value).toBe('Not sure');
    expect(s[3].rows).toEqual([{ label: THREAT_QUESTIONS[0].label, value: '', detail: 'Phone numbers and BVN' }]);
    expect(s[4].rows[0]).toMatchObject({ label: NDPA_ITEMS[0].title, value: 'Yes' });
  });

  it('shows only what was shared, and survives junk', () => {
    expect(materialSections({ project: {}, answers: [] })).toEqual([]);
    expect(materialSections(null)).toEqual([]);
    expect(materialSections({ scan: { findings: 'nope' } })[0].rows).toEqual([]);
  });
});

// ── POST /api/securebuild/reviews ────────────────────────────────────────────
describe('POST /api/securebuild/reviews', () => {
  const ALL = { share_scan: true, share_checklists: true, share_audit: false, share_ndpa: false };

  it('opens a free pilot request with no payment, on the server price', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [{ data: { id: REQUEST, project_id: PROJECT, amount_kobo: null, currency: null }, error: null }] });
    const r = await post({ op: 'request', projectId: PROJECT, shares: { ...ALL, amount_kobo: 1 }, consent: true, amountKobo: 1 });
    expect(r.code).toBe(200);
    expect(r.body).toEqual({ status: 'open', requestId: REQUEST });
    expect(r.headers['Cache-Control']).toBe('no-store');
    const [row] = calls(mocks.svc, 'insert')[0];
    expect(row).toMatchObject({ project_id: PROJECT, owner_id: USER, status: 'open', amount_kobo: null, currency: null, ...ALL });
    expect(row).not.toHaveProperty('auditor_id');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('needs consent, something to share, and the caller\'s own project', async () => {
    expect((await post({ op: 'request', projectId: PROJECT, shares: ALL, consent: 'yes' })).code).toBe(400);
    expect((await post({ op: 'request', projectId: PROJECT, shares: {}, consent: true })).code).toBe(400);
    mocks.project = { ...mocks.project, owner_id: 'someone-else' };
    expect((await post({ op: 'request', projectId: PROJECT, shares: ALL, consent: true })).code).toBe(404);
    expect(mocks.svc.from).not.toHaveBeenCalledWith('sb_review_requests');
  });

  it('refuses a second live request and says so', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [{ data: null, error: { code: '23505', message: 'dup' } }] });
    const r = await post({ op: 'request', projectId: PROJECT, shares: ALL, consent: true });
    expect(r.code).toBe(409);
    expect(r.body.error).toMatch(/already has a review/);
  });

  it('answers 503 when the migration is missing', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [{ data: null, error: { code: 'PGRST205', message: 'missing' } }] });
    expect((await post({ op: 'request', projectId: PROJECT, shares: ALL, consent: true })).body.kind).toBe('not_set_up');
  });

  it('will not take a paid request while billing is off', async () => {
    mocks.price = 500000;
    const r = await post({ op: 'request', projectId: PROJECT, shares: ALL, consent: true });
    expect(r.code).toBe(503);
    expect(r.body.kind).toBe('not_configured');
    expect(mocks.svc.from).not.toHaveBeenCalledWith('sb_review_requests');
  });

  it('starts a Paystack checkout for a priced request, back to the project page', async () => {
    mocks.price = 500000;
    process.env.PAYSTACK_SECRET_KEY = SECRET;
    mocks.svc = serviceDb({ sb_review_requests: [
      { data: { id: REQUEST, project_id: PROJECT, amount_kobo: 500000, currency: 'NGN' }, error: null },
      { data: null, error: null },
    ] });
    fetch.mockResolvedValue(paystackOk({ authorization_url: 'https://checkout.paystack.com/x', reference: 'r' }));
    const r = await post({ op: 'request', projectId: PROJECT, shares: ALL, consent: true });
    expect(r.code).toBe(200);
    expect(r.body).toMatchObject({ status: 'awaiting_payment', authorizationUrl: 'https://checkout.paystack.com/x' });
    expect(calls(mocks.svc, 'insert')[0][0]).toMatchObject({ status: 'awaiting_payment', amount_kobo: 500000, currency: 'NGN' });
    const sent = JSON.parse(fetch.mock.calls[0][1].body);
    expect(sent.amount).toBe(500000);
    expect(sent.reference).toMatch(REVIEW_REFERENCE_PATTERN);
    expect(sent.callback_url).toMatch(new RegExp(`/securebuild/projects/${PROJECT}$`));
    expect(calls(mocks.svc, 'update')[0][0]).toEqual({ payment_reference: sent.reference });
  });

  it('pays only the caller\'s own request that is waiting for payment', async () => {
    process.env.PAYSTACK_SECRET_KEY = SECRET;
    mocks.svc = serviceDb({ sb_review_requests: [{ data: { id: REQUEST, owner_id: 'someone-else', status: 'awaiting_payment', amount_kobo: 500000, currency: 'NGN' }, error: null }] });
    expect((await post({ op: 'pay', requestId: REQUEST })).code).toBe(404);
    expect((await post({ op: 'pay', requestId: 'nope' })).code).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects an unknown op and GET', async () => {
    expect((await post({ op: 'refund' })).code).toBe(400);
    const r = response();
    await reviews({ method: 'GET', headers: {} }, r);
    expect(r.code).toBe(405);
  });
});

// ── Settling a payment ───────────────────────────────────────────────────────
describe('settleReviewPayment', () => {
  const row = { id: REQUEST, owner_id: USER, project_id: PROJECT, status: 'awaiting_payment', amount_kobo: 500000, currency: 'NGN', paid_at: null };
  const paid = (over = {}) => paystackOk({ status: 'success', reference: REF, amount: 500000, currency: 'NGN', id: 99, ...over });
  beforeEach(() => { process.env.PAYSTACK_SECRET_KEY = SECRET; });

  it('mints references that can never be mistaken for Premium ones', () => {
    expect(newReviewReference()).toMatch(REVIEW_REFERENCE_PATTERN);
    expect(newReviewReference()).not.toBe(newReviewReference());
    expect(reviewCallbackUrl(PROJECT)).toMatch(new RegExp(`^https://[^/]+/securebuild/projects/${PROJECT}$`));
  });

  it('opens the request once Paystack confirms the full amount', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [{ data: row, error: null }, { data: [{ id: REQUEST }], error: null }] });
    fetch.mockResolvedValue(paid());
    expect(await settleReviewPayment(REF, { expectedUserId: USER })).toEqual({ status: 'paid', projectId: PROJECT });
    const [update] = calls(mocks.svc, 'update')[0];
    expect(update).toMatchObject({ status: 'open', provider_transaction_id: '99' });
    expect(calls(mocks.svc, 'eq')).toContainEqual(['status', 'awaiting_payment']);
  });

  it('does not open an underpaid or wrong-currency request', async () => {
    for (const over of [{ amount: 499999 }, { currency: 'USD' }, { reference: `sbrev_${'c'.repeat(32)}` }]) {
      mocks.svc = serviceDb({ sb_review_requests: [{ data: row, error: null }] });
      fetch.mockResolvedValue(paid(over));
      expect((await settleReviewPayment(REF)).status).toBe('mismatch');
      expect(calls(mocks.svc, 'update')).toEqual([]);
    }
  });

  it('will not settle someone else\'s reference, or a reference it did not mint', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [{ data: row, error: null }] });
    expect((await settleReviewPayment(REF, { expectedUserId: 'another-user' })).status).toBe('unknown');
    expect((await settleReviewPayment(`arete_${'a'.repeat(32)}`)).status).toBe('unknown');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('is idempotent, and waits on a pending or failed charge', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [{ data: { ...row, paid_at: '2026-12-01T00:00:00Z', status: 'open' }, error: null }] });
    expect((await settleReviewPayment(REF)).status).toBe('paid');
    expect(fetch).not.toHaveBeenCalled();

    mocks.svc = serviceDb({ sb_review_requests: [{ data: row, error: null }] });
    fetch.mockResolvedValue(paid({ status: 'ongoing' }));
    expect((await settleReviewPayment(REF)).status).toBe('pending');
    mocks.svc = serviceDb({ sb_review_requests: [{ data: row, error: null }] });
    fetch.mockResolvedValue(paid({ status: 'abandoned' }));
    expect((await settleReviewPayment(REF)).status).toBe('failed');
  });

  it('settles an older checkout the request no longer names, through Paystack\'s record', async () => {
    const OLD = `sbrev_${'d'.repeat(32)}`;
    mocks.svc = serviceDb({ sb_review_requests: [
      { data: null, error: null },
      { data: { ...row, payment_reference: REF }, error: null },
      { data: [{ id: REQUEST }], error: null },
    ] });
    fetch.mockResolvedValue(paid({ reference: OLD, metadata: { kind: 'sb_review', request_id: REQUEST } }));
    expect(await settleReviewPayment(OLD, { expectedUserId: USER })).toEqual({ status: 'paid', projectId: PROJECT });
    expect(calls(mocks.svc, 'eq')).toContainEqual(['id', REQUEST]);
    expect(calls(mocks.svc, 'update')[0][0]).toMatchObject({ status: 'open', payment_reference: OLD });
  });

  it('ignores a reference Paystack does not tie to a review request', async () => {
    const OLD = `sbrev_${'d'.repeat(32)}`;
    mocks.svc = serviceDb({ sb_review_requests: [{ data: null, error: null }] });
    fetch.mockResolvedValue(paid({ reference: OLD, metadata: { kind: 'premium' } }));
    expect((await settleReviewPayment(OLD)).status).toBe('unknown');
    expect(calls(mocks.svc, 'update')).toEqual([]);
  });

  it('notices when the update matched nothing: settled twice at once, or cancelled meanwhile', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [
      { data: row, error: null }, { data: [], error: null },
      { data: { ...row, status: 'open', paid_at: '2026-12-05T00:00:00Z', payment_reference: REF }, error: null },
    ] });
    fetch.mockResolvedValue(paid());
    expect((await settleReviewPayment(REF)).status).toBe('paid');
    expect(mocks.capture).not.toHaveBeenCalled();

    mocks.svc = serviceDb({ sb_review_requests: [
      { data: row, error: null }, { data: [], error: null }, { data: { ...row, status: 'cancelled' }, error: null },
    ] });
    expect((await settleReviewPayment(REF)).status).toBe('cancelled');
    expect(mocks.capture).toHaveBeenCalledTimes(1);
  });

  it('flags a second paid checkout for a request that is already paid', async () => {
    const OLD = `sbrev_${'d'.repeat(32)}`;
    mocks.svc = serviceDb({ sb_review_requests: [
      { data: null, error: null },
      { data: { ...row, status: 'open', paid_at: '2026-12-05T00:00:00Z', payment_reference: REF }, error: null },
    ] });
    fetch.mockResolvedValue(paid({ reference: OLD, metadata: { kind: 'sb_review', request_id: REQUEST } }));
    expect((await settleReviewPayment(OLD)).status).toBe('paid');
    expect(mocks.capture).toHaveBeenCalledTimes(1);
    expect(calls(mocks.svc, 'update')).toEqual([]);
  });

  it('flags a payment for a request cancelled meanwhile, for a person to refund', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [{ data: { ...row, status: 'cancelled' }, error: null }] });
    fetch.mockResolvedValue(paid());
    expect((await settleReviewPayment(REF)).status).toBe('cancelled');
    expect(mocks.capture).toHaveBeenCalledTimes(1);
    expect(calls(mocks.svc, 'update')).toEqual([]);
  });
});

describe('Paystack webhook for a review', () => {
  const sign = (raw) => crypto.createHmac('sha512', SECRET).update(raw).digest('hex');
  const send = async (event) => {
    const raw = JSON.stringify(event);
    const r = response();
    await webhook({ method: 'POST', body: event, headers: { 'x-paystack-signature': sign(raw) } }, r);
    return r;
  };
  beforeEach(() => { process.env.PAYSTACK_SECRET_KEY = SECRET; });

  it('settles an sbrev_ charge through the review path, verified with Paystack', async () => {
    mocks.svc = serviceDb({ sb_review_requests: [
      { data: { id: REQUEST, owner_id: USER, project_id: PROJECT, status: 'awaiting_payment', amount_kobo: 500000, currency: 'NGN', paid_at: null }, error: null },
      { data: [{ id: REQUEST }], error: null },
    ] });
    fetch.mockResolvedValue(paystackOk({ status: 'success', reference: REF, amount: 500000, currency: 'NGN', id: 7 }));
    const r = await send({ event: 'charge.success', data: { reference: REF, amount: 1 } });
    expect(r.body).toEqual({ received: true, status: 'paid' });
    expect(fetch.mock.calls[0][0]).toContain(`/transaction/verify/${REF}`);
  });

  it('leaves a review refund to an admin', async () => {
    const r = await send({ event: 'refund.processed', data: { transaction_reference: REF } });
    expect(r.body).toEqual({ received: true, status: 'manual' });
    expect(fetch).not.toHaveBeenCalled();
  });
});

// ── Screens ──────────────────────────────────────────────────────────────────
describe('ReviewRequestPanel', () => {
  const renderPanel = (path = '/securebuild/projects/p') => render(
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/securebuild/projects/p" element={<ReviewRequestPanel project={{ id: PROJECT }} />} /></Routes></MemoryRouter>,
  );

  it('asks for consent before sending, and sends the ticked shares', async () => {
    mocks.requests = { status: 'ready', requests: [], reload: vi.fn() };
    mocks.callSecureBuild.mockResolvedValue({ status: 'open', requestId: REQUEST });
    renderPanel();
    expect(screen.getByText(/Free while the programme is in its pilot/)).toBeInTheDocument();
    expect(screen.getByText(NEVER_SHARED)).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /Ask for a student review/ });
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/My NDPA checklist answers/));
    fireEvent.click(screen.getByLabelText(/I agree to share the parts I ticked/));
    fireEvent.click(button);
    await waitFor(() => expect(mocks.requests.reload).toHaveBeenCalled());
    expect(mocks.callSecureBuild).toHaveBeenCalledWith('reviews', {
      op: 'request', projectId: PROJECT, consent: true,
      shares: { share_scan: true, share_checklists: true, share_audit: true, share_ndpa: false },
    });
  });

  it('shows a finished review with the disclaimer, never the reviewer', () => {
    mocks.requests = { status: 'ready', reload: vi.fn(), requests: [{
      id: REQUEST, status: 'submitted', submitted_at: '2026-12-01T10:00:00Z', review_summary: 'Mostly fine; fix the webhook.', review_body: 'Details here.',
    }] };
    renderPanel();
    expect(screen.getByText('Mostly fine; fix the webhook.')).toBeInTheDocument();
    expect(screen.getByText(REVIEW_DISCLAIMER)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask for another review' })).toBeInTheDocument();
  });

  it('lets the builder cancel an unpaid open request', async () => {
    mocks.requests = { status: 'ready', reload: vi.fn(), requests: [{ id: REQUEST, status: 'open', paid_at: null, share_scan: true }] };
    mocks.sbRpc.mockResolvedValue({ data: null, error: '' });
    renderPanel();
    expect(screen.getByText('Waiting for a student auditor')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel the request' }));
    await waitFor(() => expect(mocks.sbRpc).toHaveBeenCalledWith('sb_cancel_review', { p_request: REQUEST }));
  });

  it('finishes the Paystack return trip once', async () => {
    mocks.requests = { status: 'ready', requests: [], reload: vi.fn() };
    mocks.callSecureBuild.mockResolvedValue({ status: 'paid' });
    renderPanel(`/securebuild/projects/p?reference=${REF}&trxref=${REF}`);
    expect(await screen.findByText(/Payment received/)).toBeInTheDocument();
    expect(mocks.callSecureBuild).toHaveBeenCalledTimes(1);
    expect(mocks.callSecureBuild).toHaveBeenCalledWith('reviews', { op: 'verify', reference: REF });
  });
});

describe('SecureBuildAuditors', () => {
  const renderPage = () => render(<MemoryRouter><SecureBuildAuditors /></MemoryRouter>);

  it('needs every commitment and a real motivation to apply', async () => {
    mocks.home = { status: 'ready', auditor: null, open: [], mine: [], reload: vi.fn() };
    mocks.sbRpc.mockResolvedValue({ data: null, error: 'Solve at least 12 Security rooms first (you have 3).' });
    renderPage();
    expect(screen.getByText(new RegExp(`solve at least ${AUDITOR_MIN_ROOMS} of the 18`))).toBeInTheDocument();
    const send = screen.getByRole('button', { name: 'Send my application' });
    fireEvent.change(screen.getByLabelText(/Why do you want to review/), { target: { value: 'I have solved the web rooms and want practice.' } });
    expect(send).toBeDisabled();
    AUDITOR_COMMITMENTS.forEach((c) => fireEvent.click(screen.getByLabelText(c)));
    expect(send).toBeEnabled();
    fireEvent.click(send);
    expect(await screen.findByRole('alert')).toHaveTextContent('you have 3');
    expect(mocks.sbRpc).toHaveBeenCalledWith('sb_apply_auditor', { p_motivation: 'I have solved the web rooms and want practice.', p_agreed: true });
  });

  it('shows an approved auditor the queue by product kind, and lets them take one', async () => {
    mocks.home = {
      status: 'ready', auditor: { status: 'approved' }, reload: vi.fn(), mine: [],
      open: [{ id: REQUEST, project_type: 'web_app', project_category: 'fintech', paid: false, share_scan: true, share_ndpa: true, created_at: '2026-12-01T00:00:00Z' }],
    };
    mocks.sbRpc.mockResolvedValue({ data: REQUEST, error: '' });
    renderPage();
    const row = screen.getByRole('button', { name: 'Take this review' }).closest('li');
    expect(row).toHaveTextContent('Web app · Fintech · pilot review');
    expect(row).toHaveTextContent('Shares: scan, NDPA');
    fireEvent.click(screen.getByRole('button', { name: 'Take this review' }));
    await waitFor(() => expect(mocks.home.reload).toHaveBeenCalled());
    expect(mocks.sbRpc).toHaveBeenCalledWith('sb_claim_review', { p_request: REQUEST });
  });

  it('says when the programme is not set up', () => {
    mocks.home = { status: 'not_set_up', auditor: null, open: [], mine: [], reload: vi.fn() };
    renderPage();
    expect(screen.getByText(/not set up on this server yet/)).toBeInTheDocument();
  });
});

describe('SecureBuildReviewWorkspace', () => {
  const renderWorkspace = () => render(
    <MemoryRouter initialEntries={[`/securebuild/auditors/reviews/${REQUEST}`]}>
      <Routes>
        <Route path="/securebuild/auditors/reviews/:id" element={<SecureBuildReviewWorkspace />} />
        <Route path="/securebuild/auditors" element={<p>Programme home</p>} />
      </Routes>
    </MemoryRouter>,
  );

  it('shows the shared material and submits a review within the limits', async () => {
    mocks.sbRpc.mockImplementation(async (name) => (name === 'sb_review_material'
      ? { data: { project: { type: 'web_app', category: 'fintech' }, ndpa: [{ item_key: NDPA_ITEMS[0].key, answer: 'no' }] }, error: '' }
      : { data: null, error: '' }));
    renderWorkspace();
    expect(await screen.findByText(NDPA_ITEMS[0].title)).toBeInTheDocument();
    expect(screen.getByText(/never visit, scan, test or sign in to their product/)).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Submit the review' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/how is it doing/), { target: { value: 'Answers suggest no breach plan yet.' } });
    fireEvent.change(screen.getByLabelText(/The review/), { target: { value: 'x'.repeat(BODY_MIN) } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(await screen.findByText('Programme home')).toBeInTheDocument();
    expect(mocks.sbRpc).toHaveBeenCalledWith('sb_submit_review', { p_request: REQUEST, p_summary: 'Answers suggest no breach plan yet.', p_body: 'x'.repeat(BODY_MIN) });
  });

  it('says plainly when the claim is not theirs or has lapsed', async () => {
    mocks.sbRpc.mockResolvedValue({ data: null, error: 'Unknown review.' });
    renderWorkspace();
    expect(await screen.findByRole('alert')).toHaveTextContent('not yours, or your claim has lapsed');
  });
});

// ── An admin checks each new auditor's first reviews (20261209000000) ────────
describe('first reviews are checked by an admin', () => {
  const fn = (name) => {
    const start = SQL_CHECK.indexOf(`FUNCTION ${name}(`);
    return SQL_CHECK.slice(start, SQL_CHECK.indexOf('$$;', start));
  };

  it('holds an auditor\'s first reviews where the builder cannot read them', () => {
    expect(fn('sb_submit_review')).toContain(`v_published < ${HELD_FIRST_REVIEWS}`);
    expect(fn('sb_submit_review')).toMatch(/SET status = 'held'[^;]*held_summary = btrim\(p_summary\), held_body = btrim\(p_body\)/);
    expect(fn('sb_admin_return_review')).toContain(`BETWEEN ${RETURN_NOTE_MIN} AND ${RETURN_NOTE_MAX}`);
    // A held review counts as work in hand until two are published.
    expect(fn('sb_claim_review')).toContain(`(status = 'held' AND v_published < ${HELD_FIRST_REVIEWS})`);
    expect(fn('sb_claim_review')).toContain(`IF v_in_hand >= ${MAX_LIVE_CLAIMS} THEN`);
    // The builder's grant names its columns; the held text is not among them.
    const grant = SQL.slice(SQL.indexOf('GRANT SELECT (id, project_id'), SQL.indexOf('ON sb_review_requests TO authenticated'));
    expect(grant).not.toMatch(/held_|admin_note/);
    expect(SQL_CHECK).not.toMatch(/GRANT SELECT[^;]*ON sb_review_requests/);
    expect(SQL_CHECK).toMatch(/one_live_or_held[\s\S]*'claimed', 'held'\)/);
  });

  it('never hands one auditor\'s draft to another', () => {
    for (const name of ['sb_claim_review', 'sb_release_review', 'sb_admin_release_review', 'sb_admin_cancel_review', 'sb_admin_set_auditor']) {
      expect(fn(name)).toContain('held_summary = NULL, held_body = NULL, admin_note = NULL');
    }
    expect(fn('sb_review_material')).toContain('r.auditor_id IS DISTINCT FROM auth.uid()');
    expect(fn('sb_admin_return_review')).toContain("a.status = 'approved'");
  });

  it('tells the builder a review is being checked, with nothing to cancel', () => {
    mocks.requests = { status: 'ready', reload: vi.fn(), requests: [{ id: REQUEST, status: 'held', paid_at: null, share_scan: true }] };
    render(<MemoryRouter><ReviewRequestPanel project={{ id: PROJECT }} /></MemoryRouter>);
    expect(screen.getByText(STATUS_LABEL.held)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel the request' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ask for/ })).toBeNull();
  });

  it('shows the auditor a held review and an admin\'s note', () => {
    mocks.home = {
      status: 'ready', auditor: { status: 'approved' }, reload: vi.fn(), open: [],
      mine: [
        { id: 'a', status: 'held', live: false, project_type: 'api', project_category: 'health', submitted_at: '2026-12-02T00:00:00Z' },
        { id: REQUEST, status: 'claimed', live: true, project_type: 'web_app', project_category: 'fintech', claimed_at: '2026-12-03T00:00:00Z', admin_note: 'Say which finding to fix first.' },
      ],
    };
    render(<MemoryRouter><SecureBuildAuditors /></MemoryRouter>);
    expect(screen.getByText(new RegExp(`An admin reads your first ${HELD_FIRST_REVIEWS} reviews`))).toBeInTheDocument();
    expect(screen.getByText(/an admin is reading it before the builder does/)).toBeInTheDocument();
    expect(screen.getByText('Admin’s note: Say which finding to fix first.')).toBeInTheDocument();
  });

  it('reopens a sent-back review with the draft and the note', async () => {
    const draft = { summary: 'My first summary, good enough?', body: 'y'.repeat(BODY_MIN), admin_note: 'Say which finding to fix first.' };
    mocks.sbRpc.mockResolvedValue({ data: { project: { type: 'web_app', category: 'fintech' }, draft }, error: '' });
    render(
      <MemoryRouter initialEntries={[`/securebuild/auditors/reviews/${REQUEST}`]}>
        <Routes><Route path="/securebuild/auditors/reviews/:id" element={<SecureBuildReviewWorkspace />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('An admin sent this review back')).toBeInTheDocument();
    expect(screen.getByText(draft.admin_note)).toBeInTheDocument();
    expect(screen.getByLabelText(/how is it doing/)).toHaveValue(draft.summary);
    expect(screen.getByLabelText(/The review/)).toHaveValue(draft.body);
  });

  it('prefills the payout with the auditor\'s share of what the builder paid', async () => {
    const reviews = [{ id: REQUEST, status: 'submitted', project_name: 'KoboPay', owner_email: 'b@example.com', auditor_email: 'a@example.com',
      amount_kobo: 700000, paid_at: '2026-12-01T00:00:00Z', review_summary: 'Summary.', review_body: 'Body.', created_at: '2026-12-01T00:00:00Z' }];
    mocks.sbRpc.mockImplementation(async (name) => {
      if (name === 'sb_admin_auditors') return { data: [], error: '' };
      if (name === 'sb_admin_reviews') return { data: reviews, error: '' };
      return { data: 'ok', error: '' };
    });
    render(<AuditorAdminPanel />);
    expect(await screen.findByLabelText('Paid to auditor (₦)')).toHaveValue('4200');
    expect(screen.getByText(/Owed: ₦4,200 \(60% of the ₦7,000 the builder paid\)/)).toBeInTheDocument();
  });

  it('lets an admin publish a held review or send it back with a note', async () => {
    const reviews = [{ id: REQUEST, status: 'held', project_name: 'KoboPay', owner_email: 'b@example.com', auditor_email: 'a@example.com',
      review_summary: 'Held summary text here.', review_body: 'Held body.', created_at: '2026-12-01T00:00:00Z' }];
    mocks.sbRpc.mockImplementation(async (name) => {
      if (name === 'sb_admin_auditors') return { data: [], error: '' };
      if (name === 'sb_admin_reviews') return { data: reviews, error: '' };
      return { data: 'ok', error: '' };
    });
    render(<AuditorAdminPanel />);
    expect(await screen.findByText('1 waiting for your check')).toBeInTheDocument();
    const back = screen.getByRole('button', { name: 'Send back to the auditor' });
    expect(back).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/tell the auditor what to change/i), { target: { value: 'Say which finding to fix first.' } });
    fireEvent.click(back);
    await waitFor(() => expect(mocks.sbRpc).toHaveBeenCalledWith('sb_admin_return_review', { p_request: REQUEST, p_note: 'Say which finding to fix first.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish to the builder' }));
    await waitFor(() => expect(mocks.sbRpc).toHaveBeenCalledWith('sb_admin_publish_review', { p_request: REQUEST }));
  });
});

// The material function is rewritten by later migrations, so the newest one is
// what a database runs. CI cannot run SQL; supabase/tests/securebuild_auditors_rls.sql
// is the live check, and these keep the redaction from being dropped by a rewrite.
describe('the auditor cannot tell whose product it is', () => {
  const dir = resolve(__dirname, '../../supabase/migrations');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const latest = (fn) => {
    const defining = files.filter((f) => new RegExp(`CREATE OR REPLACE FUNCTION ${fn}\\(`).test(readFileSync(resolve(dir, f), 'utf8')));
    const sql = readFileSync(resolve(dir, defining.at(-1)), 'utf8');
    const start = sql.indexOf(`CREATE OR REPLACE FUNCTION ${fn}(`);
    return sql.slice(start, sql.indexOf('$$;', start));
  };

  it('redacts every evidence string and threat-model answer the auditor reads', () => {
    const body = latest('sb_review_material');
    expect(body).toMatch(/sb_reviewer_terms\(p\.url, p\.verified_host, p\.repo_url, p\.name\)/);
    expect(body).toMatch(/sb_reviewer_redact\(f\.evidence_masked, v_terms\)/);
    expect(body).toMatch(/sb_reviewer_redact\(e\.value #>> '\{\}', v_terms\)/);
    expect(body).toMatch(/WHEN f\.finding_key = 'scan\.offsite_redirect' THEN NULL/);
    // Only the redacted form of evidence is ever built.
    expect(body.match(/f\.evidence_masked/g)).toHaveLength(1);
    expect(body).not.toMatch(/'(name|url|repo_url|verified_host|owner_id)'/);
  });

  it('hides the host, repository and name, and keeps the helpers away from users', () => {
    const terms = latest('sb_reviewer_terms');
    for (const part of ['p_url', 'p_verified_host', 'p_repo_url', 'p_name']) expect(terms).toContain(part);
    const sql = readFileSync(resolve(dir, '20261211000000_securebuild_reviewer_redaction.sql'), 'utf8');
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION sb_reviewer_terms\(TEXT, TEXT, TEXT, TEXT\) FROM PUBLIC, anon, authenticated;/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION sb_reviewer_redact\(TEXT, TEXT\[\]\) FROM PUBLIC, anon, authenticated;/);
    expect(sql.trimEnd().endsWith("NOTIFY pgrst, 'reload schema';")).toBe(true);
  });

  it('tells the builder what is hidden', () => {
    const scan = SHARE_OPTIONS.find((o) => o.key === 'share_scan');
    const audit = SHARE_OPTIONS.find((o) => o.key === 'share_audit');
    expect(scan.hint).toMatch(/site address, repository and product name are replaced/);
    expect(audit.hint).toMatch(/leave out anything else that identifies you/);
  });
});
