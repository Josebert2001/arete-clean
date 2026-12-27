import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthRetryableFetchError, AuthApiError } from '@supabase/supabase-js';

// The real client against a fake network: this is about what supabase-js does
// to a stored session, so mocking the client would prove nothing.
const KEY = 'sb-demo-auth-token';
const expired = { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 1000, user: { id: 'u1' } };
let lib;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.setItem(KEY, JSON.stringify(expired));
});
afterEach(async () => {
  await lib?.supabase.auth.stopAutoRefresh();
  vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear();
});

describe('a stored session while Supabase is unavailable', () => {
  it.each([402, 540])('survives a %s and still names the student', async (status) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"message":"exceed_egress_quota"}', { status })));
    lib = await import('../lib/supabase');
    const { data, error } = await lib.supabase.auth.getSession();
    expect(data.session).toBeNull();
    expect(localStorage.getItem(KEY)).not.toBeNull();
    expect(lib.userDuringOutage(error)?.id).toBe('u1');
  }, 60000);

  it('is dropped when the server really rejects it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"code":"refresh_token_not_found","message":"no"}', { status: 400 })));
    lib = await import('../lib/supabase');
    const { error } = await lib.supabase.auth.getSession();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(lib.userDuringOutage(error)).toBeNull();
  });

  it('only counts connection failures as an outage', async () => {
    lib = await import('../lib/supabase');
    expect(lib.userDuringOutage(new AuthRetryableFetchError('x', 503))?.id).toBe('u1');
    expect(lib.userDuringOutage(new AuthApiError('x', 400, 'bad'))).toBeNull();
    expect(lib.userDuringOutage(null)).toBeNull();
  });
});
