import { beforeEach, describe, expect, it, vi } from 'vitest';

const USER = '11111111-1111-4111-8111-111111111111';
const PROJECT = '22222222-2222-4222-8222-222222222222';
const TOKEN = 'a'.repeat(32);

const state = vi.hoisted(() => ({ project: null, savedRows: [], updates: [] }));

function table(name) {
  const builder = {
    select() { return builder; },
    update(row) { state.updates.push({ table: name, row }); builder.op = 'update'; return builder; },
    insert() { return builder; },
    eq() { return builder; },
    maybeSingle() { return Promise.resolve({ data: name === 'sb_projects' ? state.project : null, error: null }); },
    then(resolve) {
      if (builder.op === 'update') return resolve({ data: state.savedRows, error: null });
      return resolve({ data: null, error: null });
    },
  };
  return builder;
}

vi.mock('../../api/_securebuild/common.js', () => ({
  guard: async () => ({ student: { user: { id: USER }, db: { from: table } }, svc: { from: table } }),
  loadOwnProject: async () => ({ project: state.project }),
  audit: async () => {},
}));
vi.mock('../../api/_lib/securebuild/verifyOwnership.js', () => ({
  verifyOwnership: async () => ({ verified: true, method: 'dns', attempts: [{ method: 'dns', ok: true, detail: 'Found it.' }] }),
}));

const { default: verify } = await import('../../api/_securebuild/verify.js');

function res() {
  return {
    code: 200, body: null,
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
  };
}
const call = async () => { const r = res(); await verify({ method: 'POST', body: { projectId: PROJECT }, headers: {} }, r); return r; };

beforeEach(() => {
  state.project = { id: PROJECT, owner_id: USER, url: 'https://shop.example.com', verify_token: TOKEN, verified: false };
  state.savedRows = [{ id: PROJECT }];
  state.updates = [];
});

describe('POST /api/securebuild/verify', () => {
  it('saves and reports the verification', async () => {
    const r = await call();
    expect(r.code).toBe(200);
    expect(r.body).toMatchObject({ verified: true, method: 'dns', host: 'shop.example.com' });
    expect(state.updates[0].row).toMatchObject({ verified: true, verified_host: 'shop.example.com' });
  });

  it('does not claim success when the URL changed while it checked and nothing was saved', async () => {
    state.savedRows = [];
    const r = await call();
    expect(r.code).toBe(409);
    expect(r.body.kind).toBe('url_changed');
  });
});
