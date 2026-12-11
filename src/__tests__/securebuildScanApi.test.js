import { beforeEach, describe, expect, it, vi } from 'vitest';
import { zipSync, strToU8 } from 'fflate';

const USER = '11111111-1111-4111-8111-111111111111';
const PROJECT = '22222222-2222-4222-8222-222222222222';
const TOKEN = 'a'.repeat(32);

const state = vi.hoisted(() => ({
  project: null, scanCount: 0, countError: null, inserts: [], updates: [], deletes: [], removed: [], download: null,
  verified: true, uncertain: false, siteFindings: [],
}));

// A small stand-in for the supabase-js query builder: enough for scan.js.
function table(name) {
  const q = { name, filters: [], op: 'select' };
  const builder = {
    select(_cols, opts) { if (opts?.head) q.op = 'count'; return builder; },
    insert(row) { q.op = 'insert'; q.row = row; state.inserts.push({ table: name, row }); return builder; },
    update(row) { q.op = 'update'; q.row = row; state.updates.push({ table: name, row, filters: q.filters }); return builder; },
    delete() { q.op = 'delete'; state.deletes.push({ table: name, filters: q.filters }); return builder; },
    eq(col, val) { q.filters.push([col, val]); return builder; },
    gte() { return builder; },
    gt(col, val) { q.filters.push([`${col}>`, val]); return builder; },
    lt(col, val) { q.filters.push([`${col}<`, val]); return builder; },
    maybeSingle() { return Promise.resolve({ data: name === 'sb_projects' ? state.project : null, error: null }); },
    single() { return Promise.resolve({ data: { id: `${name}-new-id` }, error: null }); },
    then(resolve) {
      // The scan writes its own row before counting, so the count includes it.
      if (q.op === 'count') return resolve({ count: state.scanCount + 1, error: state.countError });
      return resolve({ data: null, error: null });
    },
  };
  return builder;
}

const svc = {
  from: table,
  storage: {
    from: () => ({
      download: async () => (state.download ? { data: state.download, error: null } : { data: null, error: { message: 'missing' } }),
      remove: async (paths) => { state.removed.push(...paths); return { error: null }; },
    }),
  },
};

vi.mock('../../api/_lib/supabase.js', () => ({
  getStudentFromRequest: async () => ({ user: { id: USER }, db: { from: table } }),
}));
vi.mock('../../api/_lib/serviceRole.js', () => ({ serviceRoleConfigured: () => true, serviceRoleClient: () => svc }));
vi.mock('../../api/_lib/request-policy.js', () => ({
  applyApiHeaders: () => {},
  enforceRateLimit: () => ({ allowed: true, limit: 10, remaining: 9, resetAt: Date.now() + 1000 }),
  setRateLimitHeaders: () => {},
  logRequest: () => {},
  denyIfUserRateLimited: async () => false,
}));
vi.mock('../../api/_lib/securebuild/verifyOwnership.js', () => ({
  verifyOwnership: async () => ({ verified: state.verified, uncertain: !state.verified && state.uncertain, method: 'dns', attempts: [] }),
}));
vi.mock('../../api/_lib/securebuild/checks/site.js', () => ({ runSiteChecks: async () => state.siteFindings }));
vi.mock('../../api/_lib/securebuild/osv.js', () => ({ checkVulnerabilities: async () => [] }));

const { default: scan, uploadPathAllowed } = await import('../../api/_securebuild/scan.js');

function res() {
  return {
    code: 200, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; return this; },
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { return this; },
  };
}
const call = async (body) => { const r = res(); await scan({ method: 'POST', body, headers: {} }, r); return r; };

beforeEach(() => {
  Object.assign(state, {
    project: { id: PROJECT, owner_id: USER, url: 'https://shop.example.com', repo_url: null, verify_token: TOKEN, verified: true, verified_host: 'shop.example.com', verify_method: 'dns' },
    scanCount: 0, countError: null, inserts: [], updates: [], deletes: [], removed: [], download: null, verified: true, uncertain: false,
    siteFindings: [{ key: 'headers.csp_missing', evidence: 'No CSP' }, { key: 'exposed.env', evidence: 'GET /.env returned 200' }],
  });
});

describe('POST /api/securebuild/scan', () => {
  it('requires consent', async () => {
    const r = await call({ projectId: PROJECT, url: true });
    expect(r.code).toBe(400);
    expect(r.body.error).toMatch(/permission/);
  });

  it('refuses a URL scan of an unverified site', async () => {
    state.project.verified = false;
    const r = await call({ projectId: PROJECT, url: true, consent: true });
    expect(r.code).toBe(403);
    expect(state.inserts.find((i) => i.table === 'sb_scans')).toBeUndefined();
  });

  it('refuses when the verification record has gone, clears the verification and ends the badges', async () => {
    state.verified = false;
    const r = await call({ projectId: PROJECT, url: true, consent: true });
    expect(r.code).toBe(409);
    expect(state.updates.find((u) => u.table === 'sb_projects').row).toMatchObject({ verified: false });
    expect(state.updates.find((u) => u.table === 'sb_badges').row).toHaveProperty('expires_at');
    // The refused scan does not use up the day's allowance.
    expect(state.deletes.find((d) => d.table === 'sb_scans')).toBeDefined();
  });

  it('keeps the verification when the record just could not be reached', async () => {
    state.verified = false;
    state.uncertain = true;
    const r = await call({ projectId: PROJECT, url: true, consent: true });
    expect(r.code).toBe(503);
    expect(r.body.kind).toBe('verification_unreachable');
    expect(state.updates.find((u) => u.table === 'sb_projects')).toBeUndefined();
    expect(state.updates.find((u) => u.table === 'sb_badges')).toBeUndefined();
  });

  it('stops at the daily cap, and fails closed when it cannot count', async () => {
    state.scanCount = 4;
    expect((await call({ projectId: PROJECT, url: true, consent: true })).code).toBe(200);
    state.scanCount = 5;
    expect((await call({ projectId: PROJECT, url: true, consent: true })).code).toBe(429);
    state.scanCount = 0;
    state.countError = { message: 'db down' };
    expect((await call({ projectId: PROJECT, url: true, consent: true })).code).toBe(503);
  });

  it('counts after writing its own row, and gives the row back when refused', async () => {
    state.scanCount = 5;
    state.inserts = [];
    await call({ projectId: PROJECT, url: true, consent: true });
    expect(state.inserts[0].table).toBe('sb_scans');
    expect(state.deletes.find((d) => d.table === 'sb_scans').filters).toEqual([['id', 'sb_scans-new-id']]);
  });

  it('scores a URL scan and stores the findings with catalogue data', async () => {
    const r = await call({ projectId: PROJECT, url: true, consent: true });
    expect(r.code).toBe(200);
    expect(r.body).toMatchObject({ status: 'done', score: 71, grade: 'C', badgeId: null });
    const rows = state.inserts.find((i) => i.table === 'sb_findings').row;
    expect(rows.find((x) => x.finding_key === 'exposed.env')).toMatchObject({ severity: 'critical', owasp_ref: expect.stringMatching(/A05/), module_link: '/tracks/security/sec-access-control' });
    expect(state.inserts.some((i) => i.table === 'sb_audit_events')).toBe(true);
  });

  it('issues a badge for a grade B or better site scan', async () => {
    state.siteFindings = [{ key: 'headers.permissions_missing' }];
    const r = await call({ projectId: PROJECT, url: true, consent: true });
    expect(r.body.grade).toBe('A');
    expect(r.body.badgeId).toBe('sb_badges-new-id');
  });

  it('withholds the badge when a site check could not finish, and ends the current ones', async () => {
    state.siteFindings = [{ key: 'scan.check_failed', evidence: 'The security headers check could not finish.' }];
    const r = await call({ projectId: PROJECT, url: true, consent: true });
    expect(r.body).toMatchObject({ grade: 'A', badgeId: null, complete: false });
    expect(state.inserts.find((i) => i.table === 'sb_badges')).toBeUndefined();
    expect(state.updates.find((u) => u.table === 'sb_badges').filters).toEqual([['project_id', PROJECT], ['expires_at>', expect.any(String)], ['issued_at<', expect.any(String)]]);
  });

  it('ends the current badges when a later site check scores lower', async () => {
    const r = await call({ projectId: PROJECT, url: true, consent: true });
    expect(r.body.grade).toBe('C');
    expect(state.updates.find((u) => u.table === 'sb_badges')).toBeDefined();
  });

  it('only accepts uploads from the caller\'s own folder', () => {
    expect(uploadPathAllowed(`${USER}/1733400000-abc123.zip`, USER)).toBe(true);
    expect(uploadPathAllowed(`33333333-3333-4333-8333-333333333333/1-a.zip`, USER)).toBe(false);
    expect(uploadPathAllowed(`${USER}/../x.zip`, USER)).toBe(false);
    expect(uploadPathAllowed(`${USER}/1-a.exe`, USER)).toBe(false);
  });

  it('scans an upload, masks secrets, and deletes the upload afterwards', async () => {
    const secret = `sk_${'live'}_${'Q1w2E3r4'.repeat(4)}`;
    const zip = zipSync({ 'src/pay.js': strToU8(`const k = "${secret}";`) });
    state.download = { arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) };
    const path = `${USER}/1733400000-abc123.zip`;
    const r = await call({ projectId: PROJECT, upload: { path, name: 'code.zip' }, consent: true });
    expect(r.body).toMatchObject({ status: 'done', score: 75, grade: 'B', badgeId: null });
    expect(JSON.stringify(state.inserts)).not.toContain(secret);
    expect(state.removed).toEqual([path]);
  });

  it('deletes the upload even when the request is refused', async () => {
    const path = `${USER}/1733400000-abc123.zip`;
    await call({ projectId: PROJECT, upload: { path, name: 'code.zip' } });
    expect(state.removed).toEqual([path]);
  });

  it('records a failed scan with a friendly message for an empty upload', async () => {
    state.download = { arrayBuffer: async () => new ArrayBuffer(0) };
    const r = await call({ projectId: PROJECT, upload: { path: `${USER}/1-a.zip`, name: 'code.zip' }, consent: true });
    expect(r.body).toMatchObject({ status: 'failed', error: 'The file is empty.' });
    expect(state.updates.find((u) => u.table === 'sb_scans').row.status).toBe('failed');
  });
});
