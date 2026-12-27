import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ db: null, capture: vi.fn() }));
vi.mock('../../api/_lib/serviceRole.js', () => ({
  serviceRoleConfigured: () => Boolean(mocks.db), serviceRoleClient: () => mocks.db,
}));
vi.mock('../../api/_lib/sentry.js', () => ({ captureApiError: mocks.capture }));

import { spendAiBudget, sendAiBudgetSpent } from '../../api/_lib/budget.js';
import { runCapacityCheck } from '../../api/_lib/capacity.js';
import { runKey, readRun, saveRun } from '../../api/_lib/runCache.js';
import { fetchJsonWithFallback } from '../utils/apiClient';
import { FREE_PLAN_BYTES, nearLimits } from '../data/capacity';

const counter = (row, error = null) => ({ rpc: vi.fn(async () => ({ data: row && [row], error })) });

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => {
  mocks.db = null;
  delete process.env.AI_DAILY_LIMIT; delete process.env.AI_DAILY_STRONG_LIMIT;
  vi.restoreAllMocks(); vi.unstubAllGlobals(); mocks.capture.mockClear();
});

describe('shared AI budget', () => {
  it('uses the good model, then the cheap one, then stops', async () => {
    mocks.db = counter({ allowed: true, used: 500 });
    expect(await spendAiBudget()).toEqual({ allowed: true, economy: false });
    expect(mocks.db.rpc).toHaveBeenCalledWith('consume_app_budget', { p_name: 'ai', p_limit: 1500 });
    mocks.db = counter({ allowed: true, used: 501 });
    expect(await spendAiBudget()).toEqual({ allowed: true, economy: true });
    mocks.db = counter({ allowed: false, used: 1500 });
    expect((await spendAiBudget()).allowed).toBe(false);
  });

  it('takes its limits from the environment and ignores nonsense', async () => {
    process.env.AI_DAILY_LIMIT = '20'; process.env.AI_DAILY_STRONG_LIMIT = 'lots';
    mocks.db = counter({ allowed: true, used: 1 });
    await spendAiBudget();
    expect(mocks.db.rpc).toHaveBeenCalledWith('consume_app_budget', { p_name: 'ai', p_limit: 20 });
  });

  it('allows the request when the counter is missing or broken', async () => {
    expect((await spendAiBudget()).allowed).toBe(true);
    mocks.db = counter(null, { message: 'no function' });
    expect((await spendAiBudget()).allowed).toBe(true);
    mocks.db = { rpc: async () => { throw new Error('down'); } };
    expect((await spendAiBudget()).allowed).toBe(true);
  });

  it('tells the student it is everyone’s limit, and the browser keeps those words', async () => {
    const out = {};
    const res = { setHeader: vi.fn(), status(code) { out.code = code; return this; }, json(body) { out.body = body; } };
    sendAiBudgetSpent({ headers: {} }, res, 'tutor');
    expect(out).toMatchObject({ code: 429, body: { kind: 'shared_limit' } });
    vi.stubGlobal('fetch', async () => ({ status: 429, headers: { get: () => 'application/json' }, json: async () => out.body }));
    expect((await fetchJsonWithFallback('/api/simplify', {}, '')).error).toBe(out.body.error);
  });
});

describe('saved code runs', () => {
  const program = { language: 'python3', versionIndex: '6', source: 'print(1)', stdin: '' };

  it('keys on language, code and input', () => {
    expect(runKey(program)).toMatch(/^[0-9a-f]{64}$/);
    expect(runKey(program)).toBe(runKey({ ...program }));
    for (const change of [{ source: 'print(2)' }, { stdin: '5' }, { language: 'c' }]) {
      expect(runKey({ ...program, ...change })).not.toBe(runKey(program));
    }
  });

  it.each(['import random', 'Math.random()', 'System.nanoTime()', 'srand(time(NULL))', 'new Thread(r)', 'printf("%p", x)'])('never saves a program that can vary: %s', (source) => {
    expect(runKey({ ...program, source })).toBeNull();
  });

  it.each([
    ['python3', "print({'a', 'b'})"],
    ['python3', "print({'a:1', 'b:2'})"],
    ['python3', 'print(set("hello"))'],
    ['python3', 'print({c for c in word})'],
    ['python3', 'print(a.keys() & b.keys())'],
    ['java', 'System.out.println(Set.of("a", "b"));'],
  ])('never saves a %s program whose order can vary: %s', (language, source) => {
    expect(runKey({ ...program, language, source })).toBeNull();
  });

  it.each([
    ['python3', "d = {'a': 1, 'b': 2}\nprint(f'{d} {1}')"],
    ['c', 'int a[] = {1, 2, 3};'],
    ['java', 'int[] a = {1, 2, 3};'],
  ])('still saves an ordinary %s program: %s', (language, source) => {
    expect(runKey({ ...program, language, source })).toMatch(/^[0-9a-f]{64}$/);
  });

  it('does nothing without a key or a database, and does not save a timeout', async () => {
    expect(await readRun('a'.repeat(64))).toBeNull();
    const upsert = vi.fn(async () => ({ error: null }));
    mocks.db = { from: () => ({ upsert }) };
    await saveRun(null, { output: 'x' });
    await saveRun('a'.repeat(64), { output: 'JDoodle - Timeout' });
    await saveRun('a'.repeat(64), { output: 'Student@1b6d3586' });
    await saveRun('a'.repeat(64), { output: '<__main__.Student object at 0x7f3a1c2b4d90>' });
    expect(upsert).not.toHaveBeenCalled();
    await saveRun('a'.repeat(64), { output: '1' });
    expect(upsert).toHaveBeenCalledOnce();
  });
});

describe('free-plan warning', () => {
  it('names only the limits that are close', () => {
    expect(nearLimits({ database_bytes: FREE_PLAN_BYTES.database * 0.85, storage_bytes: 10 }).map((n) => n.name)).toEqual(['database']);
    expect(nearLimits(null)).toEqual([]);
  });

  it('reports a close limit and never throws', async () => {
    await runCapacityCheck({ rpc: async (name) => ({ data: name === 'app_capacity' ? { database_bytes: FREE_PLAN_BYTES.database, storage_bytes: 0 } : null, error: null }) });
    expect(mocks.capture.mock.calls[0][0].message).toContain('database 100%');
    await expect(runCapacityCheck({})).resolves.toBeUndefined();
  });
});
