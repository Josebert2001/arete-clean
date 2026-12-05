import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const USER = '11111111-1111-4111-8111-111111111111';
const PROJECT = '22222222-2222-4222-8222-222222222222';
const SCAN = '33333333-3333-4333-8333-333333333333';
const BADGE = '44444444-4444-4444-8444-444444444444';

const state = vi.hoisted(() => ({
  project: null, scans: [], findings: [], ndpa: [], checklist: [], wizard: null, uploads: [], inserts: [], signed: null, badge: null, badgeError: null, queries: [],
}));

// Enough of the supabase-js query builder for report.js and badge.js.
function table(name) {
  const q = { name, filters: [] };
  state.queries.push(q);
  const result = () => {
    if (name === 'sb_scans') return state.scans.filter((s) => q.filters.every(([c, v]) => s[c] === v)).slice(0, 1);
    if (name === 'sb_findings') return state.findings;
    if (name === 'sb_ndpa_responses') return state.ndpa;
    if (name === 'sb_checklist_answers') return state.checklist;
    return null;
  };
  const builder = {
    select() { return builder; },
    insert(row) { state.inserts.push({ table: name, row }); return builder; },
    eq(col, val) { q.filters.push([col, val]); return builder; },
    order() { return builder; },
    limit() { return builder; },
    maybeSingle() {
      if (name === 'sb_projects') return Promise.resolve({ data: state.project, error: null });
      if (name === 'sb_badges_public') return Promise.resolve({ data: state.badge, error: state.badgeError });
      if (name === 'sb_wizard_progress') return Promise.resolve({ data: state.wizard, error: null });
      return Promise.resolve({ data: null, error: null });
    },
    then(resolve) { return resolve({ data: result(), error: null }); },
  };
  return builder;
}

const svc = {
  from: table,
  storage: {
    from: (bucket) => ({
      upload: async (path, bytes, opts) => { state.uploads.push({ bucket, path, bytes, opts }); return { error: null }; },
      createSignedUrl: async (path, seconds, opts) => {
        state.signed = { path, seconds, opts };
        return { data: { signedUrl: `https://storage.test/${path}?token=x` }, error: null };
      },
    }),
  },
};

vi.mock('../../api/_lib/supabase.js', () => ({
  getStudentFromRequest: async () => ({ user: { id: USER }, db: { from: table } }),
  anonClient: () => ({ from: table }),
}));
vi.mock('../../api/_lib/serviceRole.js', () => ({ serviceRoleConfigured: () => true, serviceRoleClient: () => svc }));
vi.mock('../../api/_lib/request-policy.js', () => ({
  applyApiHeaders: () => {},
  enforceRateLimit: () => ({ allowed: true, limit: 10, remaining: 9, resetAt: Date.now() + 1000 }),
  setRateLimitHeaders: () => {},
  logRequest: () => {},
  denyIfUserRateLimited: async () => false,
}));

const { buildAuditPdf, buildNdpaPdf, buildWizardPdf, toWinAnsi, wrapText } = await import('../../api/_lib/securebuild/pdf.js');
const { default: report, reportFileName } = await import('../../api/_securebuild/report.js');
const { default: badge, badgeSvg } = await import('../../api/_securebuild/badge.js');

function res() {
  return {
    code: 200, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; return this; },
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    send(b) { this.body = b; return this; },
    end() { return this; },
  };
}

const findings = [
  { id: 1, finding_key: 'headers.csp_missing', severity: 'medium', title: 'No Content-Security-Policy header', evidence_masked: 'No CSP', location: null, detail: {}, status: 'open' },
  { id: 2, finding_key: 'secrets.paystack_live', severity: 'critical', title: 'Live Paystack secret key in code', evidence_masked: 'sk_live_****abcd', location: 'src/pay.js:3', detail: {}, status: 'open' },
  { id: 3, finding_key: 'deps.vulnerable', severity: 'high', title: 'lodash has known vulnerabilities', detail: { vulns: [{ id: 'GHSA-1', aliases: ['CVE-2020-8203'], summary: 'Prototype pollution', fixed: '4.17.19' }] }, status: 'fixed' },
];

beforeEach(() => {
  Object.assign(state, {
    project: { id: PROJECT, owner_id: USER, name: 'KoboPay', url: 'https://kobo.example.com' },
    scans: [{ id: SCAN, project_id: PROJECT, status: 'done', sources: ['url'], target_host: 'kobo.example.com', score: 61, grade: 'C', created_at: '2026-12-01T10:00:00Z', finished_at: '2026-12-01T10:00:30Z' }],
    findings, ndpa: [], checklist: [], wizard: null, uploads: [], inserts: [], signed: null, badge: null, badgeError: null, queries: [],
  });
});

describe('PDF text handling', () => {
  it('maps text onto what the standard fonts can encode', () => {
    expect(toWinAnsi('A → B ≥ 3, ₦2,500 🚀')).toBe('A -> B >= 3, NGN 2,500 ?');
    expect(toWinAnsi('café — “quoted” • ok')).toBe('café — “quoted” • ok');
    expect(toWinAnsi('a\u0000b\tc')).toBe('a b  c');
    expect(toWinAnsi(undefined)).toBe('');
  });

  it('wraps long words such as keys and URLs instead of overflowing', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const lines = wrapText(`short words then ${'x'.repeat(300)} end`, font, 10, 200);
    expect(lines.length).toBeGreaterThan(3);
    for (const line of lines) expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(200);
    expect(lines.join('')).toContain('end');
  });
});

describe('PDF reports', () => {
  it('builds a readable audit PDF, even with emoji and missing fields', async () => {
    const bytes = await buildAuditPdf({ project: { name: 'KoboPay 🚀' }, scan: state.scans[0], findings: [...findings, { finding_key: 'future.check', severity: 'weird' }] });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(doc.getTitle()).toMatch(/KoboPay \?/);
  });

  it('builds an audit PDF with no findings and no score', async () => {
    const bytes = await buildAuditPdf({ project: null, scan: { score: null }, findings: null });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it('builds an NDPA PDF from any answers', async () => {
    for (const responses of [{}, null, { 'breach-plan': { answer: 'no', note: 'Plan due → Jan' }, consent: { answer: 'yes' } }]) {
      const bytes = await buildNdpaPdf({ project: { name: 'KoboPay' }, responses });
      expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThanOrEqual(2);
    }
  });

  it('builds a wizard fix-plan PDF from nothing, and from a full set of inputs', async () => {
    const empty = await buildWizardPdf({ project: null, answers: null, paymentAnswers: undefined, findings: null, scan: null, progress: null });
    expect((await PDFDocument.load(empty)).getPageCount()).toBe(1);
    const full = await buildWizardPdf({
      project: { name: 'KoboPay 🚀' },
      answers: { 'auth.password-hashing': 'no', 'cloud.supabase-rls': 'not_sure', 'auth.mfa': 'yes' },
      paymentAnswers: { 'webhook-signature': 'no' },
      findings,
      scan: state.scans[0],
      progress: { completed_steps: [1, 2, 9], threat_model: { data: 'BVN → wallet ₦', money: 'yes', bogus: 'x' } },
    });
    expect((await PDFDocument.load(full)).getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it('names the file after the project and the date', () => {
    expect(reportFileName('Kobo Pay!', 'audit', new Date('2026-12-05T00:00:00Z'))).toBe('kobo-pay-security-report-2026-12-05.pdf');
    expect(reportFileName('', 'ndpa', new Date('2026-12-05T00:00:00Z'))).toBe('project-ndpa-readiness-2026-12-05.pdf');
    expect(reportFileName('KoboPay', 'wizard', new Date('2026-12-05T00:00:00Z'))).toBe('kobopay-audit-fix-plan-2026-12-05.pdf');
  });
});

describe('POST /api/securebuild/report', () => {
  const call = async (body) => { const r = res(); await report({ method: 'POST', body, headers: {} }, r); return r; };

  it('rejects an unknown type or scan id before touching anything', async () => {
    expect((await call({ projectId: PROJECT, type: 'certificate' })).code).toBe(400);
    expect((await call({ projectId: PROJECT, type: 'audit', scanId: '../x' })).code).toBe(400);
    expect(state.uploads).toHaveLength(0);
  });

  it('refuses a project that is not the caller’s', async () => {
    state.project = { ...state.project, owner_id: 'someone-else' };
    expect((await call({ projectId: PROJECT, type: 'audit' })).code).toBe(404);
    expect(state.uploads).toHaveLength(0);
  });

  it('needs a finished scan for an audit report', async () => {
    state.scans = [];
    const r = await call({ projectId: PROJECT, type: 'audit' });
    expect(r.code).toBe(404);
    expect(r.body.error).toMatch(/Run a check first/);
  });

  it('stores the PDF privately under the caller’s folder and returns a short signed link', async () => {
    const r = await call({ projectId: PROJECT, type: 'audit', scanId: SCAN });
    expect(r.code).toBe(200);
    const up = state.uploads[0];
    expect(up.bucket).toBe('securebuild-reports');
    expect(up.path).toMatch(new RegExp(`^${USER}/${PROJECT}/audit-\\d+\\.pdf$`));
    expect(up.opts.contentType).toBe('application/pdf');
    expect(new TextDecoder().decode(up.bytes.slice(0, 5))).toBe('%PDF-');
    expect(state.signed.seconds).toBe(600);
    expect(state.signed.opts.download).toMatch(/^kobopay-security-report-\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(r.body.url).toContain(up.path);
    expect(state.inserts.find((i) => i.table === 'sb_reports').row).toMatchObject({ project_id: PROJECT, scan_id: SCAN, type: 'audit' });
    expect(state.inserts.find((i) => i.table === 'sb_audit_events').row).toMatchObject({ action: 'report', user_id: USER });
  });

  it('reads the scan through the caller’s own client, scoped to the project', async () => {
    await call({ projectId: PROJECT, type: 'audit', scanId: SCAN });
    const scanQuery = state.queries.find((q) => q.name === 'sb_scans');
    expect(scanQuery.filters).toEqual(expect.arrayContaining([['project_id', PROJECT], ['status', 'done'], ['id', SCAN]]));
  });

  it('builds an NDPA report with no scan', async () => {
    state.ndpa = [{ item_key: 'consent', answer: 'yes', note: null }];
    const r = await call({ projectId: PROJECT, type: 'ndpa' });
    expect(r.code).toBe(200);
    expect(state.uploads[0].path).toMatch(/\/ndpa-\d+\.pdf$/);
    expect(state.inserts.find((i) => i.table === 'sb_reports').row).toMatchObject({ scan_id: null, type: 'ndpa' });
  });
});

describe('POST /api/securebuild/report — wizard', () => {
  const call = async (body) => { const r = res(); await report({ method: 'POST', body, headers: {} }, r); return r; };

  it('builds the fix plan from the caller’s own answers and latest scan', async () => {
    state.checklist = [
      { checklist: 'wizard', item_key: 'auth.password-hashing', answer: 'no' },
      { checklist: 'payments', item_key: 'idempotency', answer: 'not_sure' },
    ];
    state.wizard = { current_step: 8, completed_steps: [1, 2, 3], threat_model: { money: 'yes' } };
    const r = await call({ projectId: PROJECT, type: 'wizard' });
    expect(r.code).toBe(200);
    expect(state.uploads[0].path).toMatch(/\/wizard-\d+\.pdf$/);
    expect(state.signed.opts.download).toMatch(/^kobopay-audit-fix-plan-/);
    expect(state.inserts.find((i) => i.table === 'sb_reports').row).toMatchObject({ scan_id: SCAN, type: 'wizard' });
    for (const t of ['sb_checklist_answers', 'sb_wizard_progress']) {
      expect(state.queries.find((q) => q.name === t).filters).toContainEqual(['project_id', PROJECT]);
    }
  });

  it('works with no scan and no saved progress', async () => {
    state.scans = [];
    const r = await call({ projectId: PROJECT, type: 'wizard' });
    expect(r.code).toBe(200);
    expect(state.inserts.find((i) => i.table === 'sb_reports').row).toMatchObject({ scan_id: null, type: 'wizard' });
  });
});

describe('GET /api/securebuild/badge', () => {
  const get = async (url, method = 'GET') => { const r = res(); await badge({ method, url, headers: {} }, r); return r; };

  it('renders a current badge without claiming "secure" or "certified"', async () => {
    state.badge = { grade: 'A', issued_at: '2026-12-01T10:00:00Z', current: true };
    const r = await get(`/api/securebuild/badge?id=${BADGE}`);
    expect(r.code).toBe(200);
    expect(r.headers['Content-Type']).toMatch(/image\/svg\+xml/);
    expect(r.headers['Cache-Control']).toMatch(/max-age=3600/);
    expect(r.body).toMatch(/Grade A · checked Dec 2026/);
    expect(r.body).toMatch(/passed automated passive checks/);
    expect(r.body).not.toMatch(/\bsecured?\b|certif/i);
    expect(r.body).not.toMatch(/<script/i);
  });

  it('says so when the badge has expired, and when there is none', async () => {
    state.badge = { grade: 'B', issued_at: '2026-01-01T00:00:00Z', current: false };
    expect((await get(`/api/securebuild/badge?id=${BADGE}`)).body).toMatch(/expired/);
    state.badge = null;
    const missing = await get(`/api/securebuild/badge?id=${BADGE}`);
    expect(missing.code).toBe(404);
    expect(missing.body).toMatch(/no current badge/);
  });

  it('rejects a bad id without a lookup, and only allows GET', async () => {
    expect((await get('/api/securebuild/badge?id=1%27%20or%201=1')).code).toBe(404);
    expect(state.queries.some((q) => q.name === 'sb_badges_public')).toBe(false);
    expect((await get(`/api/securebuild/badge?id=${BADGE}`, 'POST')).code).toBe(405);
  });

  it('does not cache a failed lookup', async () => {
    state.badgeError = { message: 'down' };
    const r = await get(`/api/securebuild/badge?id=${BADGE}`);
    expect(r.code).toBe(503);
    expect(r.headers['Cache-Control']).toBe('no-store');
  });

  it('escapes whatever it is given', () => {
    expect(badgeSvg({ grade: '<b>', issued_at: 'nope', current: true })).toMatch(/Grade &lt;b&gt;/);
  });
});
