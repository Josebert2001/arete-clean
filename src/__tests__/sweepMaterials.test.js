import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ configured: vi.fn(), client: vi.fn(), error: vi.fn(), run: vi.fn(), signal: vi.fn() }));
vi.mock('../../api/_lib/serviceRole.js', () => ({ serviceRoleConfigured: mocks.configured, serviceRoleClient: mocks.client }));
vi.mock('../../api/_lib/sentry.js', () => ({ captureApiError: mocks.error, captureCronRun: mocks.run, captureSignal: mocks.signal }));
import handler from '../../api/cron/sweep-materials.js';

const oldSecret = process.env.CRON_SECRET;
let list;
let remove;
let calls = 0;
function response() {
  return { code: null, body: null, setHeader() { return this; }, status(code) { this.code = code; this.statusCode = code; return this; }, json(body) { this.body = body; return this; }, end() { return this; } };
}
async function call(auth = 'Bearer secret') {
  // A new address each time: the job allows three calls an hour from one.
  const ip = `192.0.2.${(calls += 1)}`;
  const res = response();
  await handler({ method: 'GET', headers: { authorization: auth, 'x-real-ip': ip } }, res);
  return res;
}
beforeEach(() => {
  process.env.CRON_SECRET = 'secret';
  mocks.configured.mockReturnValue(true);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  list = vi.fn(async (folder, { offset = 0 } = {}) => offset > 0 ? { data: [], error: null } : folder === ''
    ? { data: [{ name: 'cyb-224', id: null }], error: null }
    : { data: [
      { id: '1', name: 'orphan.pdf', created_at: '2020-01-01T00:00:00Z' },
      { id: '2', name: 'kept.pdf', created_at: '2020-01-01T00:00:00Z' },
      { id: '3', name: 'fresh.pdf', created_at: new Date().toISOString() },
    ], error: null });
  remove = vi.fn(async () => ({ error: null }));
  mocks.client.mockReturnValue({
    storage: { from: () => ({ list, remove }) },
    from: () => ({ select: () => ({ in: async () => ({ data: [{ file_path: 'cyb-224/kept.pdf' }], error: null }) }) }),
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
    const res = await call();
    expect(res.code).toBe(503);
    // The log names the setting; the public answer does not.
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('CRON_SECRET'));
    expect(JSON.stringify(res.body)).not.toContain('CRON_SECRET');
  });
  it('removes only old unregistered objects', async () => {
    const res = await call();
    expect(res.code).toBe(200);
    expect(res.body).toEqual({ scanned: 3, removed: 1 });
    expect(remove).toHaveBeenCalledWith(['cyb-224/orphan.pdf']);
  });
  it('reaches leftovers past the first pages and in every course on one run', async () => {
    const old = '2020-01-01T00:00:00Z';
    const files = (n) => Array.from({ length: n }, (_, i) => ({ id: `${i}`, name: `${i === n - 1 ? 'orphan' : `kept${i}`}.pdf`, created_at: old }));
    const folders = { 'aaa-111': files(250), 'zzz-499': files(3) };
    // Pages shorter than asked for, as storage may return.
    list.mockImplementation(async (folder, { offset = 0 } = {}) => ({
      data: folder === '' ? Object.keys(folders).map(name => ({ name, id: null })) : folders[folder].slice(offset, offset + 100), error: null,
    }));
    mocks.client.mockReturnValue({
      storage: { from: () => ({ list, remove }) },
      from: () => ({ select: () => ({ in: async (_c, paths) => ({ data: paths.filter(p => !p.includes('orphan')).map(file_path => ({ file_path })), error: null }) }) }),
    });
    const res = await call();
    expect(res.body).toEqual({ scanned: 253, removed: 2 });
    expect(remove.mock.calls.flat(2).sort()).toEqual(['aaa-111/orphan.pdf', 'zzz-499/orphan.pdf']);
  });
  it('reports a good run, a failed run, a missing setting and a wrong secret', async () => {
    await call();
    expect(mocks.run).toHaveBeenLastCalledWith('sweep-materials', '0 3 * * *', true);
    list.mockRejectedValueOnce(new Error('storage down'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await call()).code).toBe(500);
    log.mockRestore();
    expect(mocks.error).toHaveBeenCalledTimes(1);
    expect(mocks.run).toHaveBeenLastCalledWith('sweep-materials', '0 3 * * *', false);
    await call('Bearer wrong');
    expect(mocks.signal).toHaveBeenLastCalledWith('cron-bad-secret', expect.anything());
    mocks.configured.mockReturnValue(false);
    await call();
    expect(mocks.signal).toHaveBeenLastCalledWith('sweep-not-configured', expect.anything());
    expect(mocks.run).toHaveBeenCalledTimes(2);
  });
});
