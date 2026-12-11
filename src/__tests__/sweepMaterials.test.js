import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ configured: vi.fn(), client: vi.fn() }));
vi.mock('../../api/_lib/serviceRole.js', () => ({ serviceRoleConfigured: mocks.configured, serviceRoleClient: mocks.client }));
import handler from '../../api/cron/sweep-materials.js';

const oldSecret = process.env.CRON_SECRET;
let list;
let remove;
let sbList;
let sbRemove;
let rpList;
let rpRemove;
const OWNER = '22222222-2222-4222-8222-222222222222';
const PROJECT = '33333333-3333-4333-8333-333333333333';
function response() {
  return { code: null, body: null, setHeader() { return this; }, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; }, end() { return this; } };
}
// The cron allows 3 runs an hour per address; give each call its own.
let callCount = 0;
async function call(auth = 'Bearer secret') {
  const res = response();
  callCount += 1;
  await handler({ method: 'GET', headers: { authorization: auth, 'x-real-ip': `192.0.2.${100 + callCount}` } }, res);
  return res;
}
beforeEach(() => {
  process.env.CRON_SECRET = 'secret';
  mocks.configured.mockReturnValue(true);
  list = vi.fn(async folder => folder === ''
    ? { data: [{ name: 'cyb-224', id: null }], error: null }
    : { data: [
      { id: '1', name: 'orphan.pdf', created_at: '2020-01-01T00:00:00Z' },
      { id: '2', name: 'kept.pdf', created_at: '2020-01-01T00:00:00Z' },
      { id: '3', name: 'fresh.pdf', created_at: new Date().toISOString() },
    ], error: null });
  remove = vi.fn(async () => ({ error: null }));
  sbList = vi.fn(async folder => folder === ''
    ? { data: [{ name: '11111111-1111-4111-8111-111111111111', id: null }], error: null }
    : { data: [
      { id: 's1', name: '1-a.zip', created_at: '2020-01-01T00:00:00Z' },
      { id: 's2', name: '2-b.json', created_at: new Date().toISOString() },
    ], error: null });
  sbRemove = vi.fn(async () => ({ error: null }));
  rpList = vi.fn(async (folder) => {
    if (folder === '') return { data: [{ name: OWNER, id: null }], error: null };
    if (folder === OWNER) return { data: [{ name: PROJECT, id: null }], error: null };
    return { data: [
      { id: 'r1', name: 'audit-1.pdf', created_at: '2020-01-01T00:00:00Z' },
      { id: 'r2', name: 'ndpa-2.pdf', created_at: '2020-01-01T00:00:00Z' },
      { id: 'r3', name: 'audit-3.pdf', created_at: new Date().toISOString() },
    ], error: null };
  });
  rpRemove = vi.fn(async () => ({ error: null }));
  const buckets = {
    'securebuild-uploads': { list: sbList, remove: sbRemove },
    'securebuild-reports': { list: rpList, remove: rpRemove },
  };
  const rows = {
    course_materials: [{ file_path: 'cyb-224/kept.pdf' }],
    sb_reports: [{ storage_path: `${OWNER}/${PROJECT}/ndpa-2.pdf` }],
  };
  mocks.client.mockReturnValue({
    storage: { from: (bucket) => buckets[bucket] ?? { list, remove } },
    from: (table) => ({ select: () => ({ in: async () => ({ data: rows[table], error: null }) }) }),
  });
});
afterEach(() => {
  if (oldSecret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = oldSecret;
  vi.clearAllMocks();
});

describe('material orphan sweep', () => {
  it('requires the cron secret', async () => {
    expect((await call('Bearer wrong')).code).toBe(401);
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it('returns 503 when secrets are unset', async () => {
    delete process.env.CRON_SECRET;
    expect((await call()).code).toBe(503);
  });
  it('removes only old unregistered objects', async () => {
    const res = await call();
    expect(res.code).toBe(200);
    expect(res.body).toEqual({ scanned: 3, removed: 1, securebuildRemoved: 1, securebuildReportsRemoved: 1 });
    expect(remove).toHaveBeenCalledWith(['cyb-224/orphan.pdf']);
  });
  it('removes SecureBuild uploads left over an hour, and only those', async () => {
    await call();
    expect(sbRemove).toHaveBeenCalledWith(['11111111-1111-4111-8111-111111111111/1-a.zip']);
  });
  it('still answers for materials when the SecureBuild bucket is missing', async () => {
    sbList.mockResolvedValue({ data: null, error: { message: 'Bucket not found' } });
    const res = await call();
    expect(res.code).toBe(200);
    expect(res.body).toMatchObject({ removed: 1, securebuildRemoved: 0 });
  });
  it('removes a SecureBuild report whose row is gone (deleted project or account), and keeps the rest', async () => {
    await call();
    expect(rpRemove).toHaveBeenCalledTimes(1);
    expect(rpRemove).toHaveBeenCalledWith([`${OWNER}/${PROJECT}/audit-1.pdf`]);
  });
  it('still answers when the reports bucket is missing', async () => {
    rpList.mockResolvedValue({ data: null, error: { message: 'Bucket not found' } });
    const res = await call();
    expect(res.code).toBe(200);
    expect(res.body).toMatchObject({ removed: 1, securebuildReportsRemoved: 0 });
  });
});

describe('SecureBuild report sweep reaches every folder', () => {
  it('pages through full folders and starts somewhere new each day, so a deleted account is reached', async () => {
    const { sweepSecureBuildReports } = await import('../../api/cron/sweep-materials.js');
    // 30 owners, each with one project folder holding 250 kept reports;
    // owner 29 deleted their account, so their 3 reports have no row.
    const owners = Array.from({ length: 30 }, (_, i) => `owner-${String(i).padStart(2, '0')}`);
    const objects = (owner) => owner === 'owner-29'
      ? ['a.pdf', 'b.pdf', 'c.pdf'].map((name, i) => ({ id: `${owner}-${i}`, name, created_at: '2020-01-01T00:00:00Z' }))
      : Array.from({ length: 250 }, (_, i) => ({ id: `${owner}-${i}`, name: `r-${i}.pdf`, created_at: '2020-01-01T00:00:00Z' }));
    const removed = [];
    const store = {
      list: async (folder, { limit = 100, offset = 0 } = {}) => {
        if (folder === '') return { data: owners.map((name) => ({ name, id: null })), error: null };
        const [owner, project] = folder.split('/');
        if (!project) return { data: [{ name: 'proj', id: null }], error: null };
        return { data: objects(owner).slice(offset, offset + limit), error: null };
      },
      remove: async (paths) => { removed.push(...paths); return { error: null }; },
    };
    const db = {
      storage: { from: () => store },
      from: () => ({ select: () => ({ in: async (_col, paths) => ({ data: paths.filter((p) => !p.startsWith('owner-29/')).map((p) => ({ storage_path: p })), error: null }) }) }),
    };
    const day = 86_400_000;
    let reached = false;
    for (let d = 0; d < owners.length && !reached; d += 1) {
      const result = await sweepSecureBuildReports(db, Date.UTC(2027, 0, 1) + d * day);
      expect(result.error).toBeNull();
      reached = removed.length === 3;
    }
    expect(removed).toEqual(['owner-29/proj/a.pdf', 'owner-29/proj/b.pdf', 'owner-29/proj/c.pdf']);
  });
});
