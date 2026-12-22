import { describe, expect, it } from 'vitest';
import { findSecrets } from '../utils/secretPatterns';

// Built at run time, so the repository never holds anything shaped like a key.
const jwt = (role) => ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify({ iss: 'supabase', role })).replace(/=+$/, ''), 'c2ln'].join('.');

describe('findSecrets', () => {
  it('finds the service_role key but allows the public anon key', () => {
    expect(findSecrets(`const k="${jwt('service_role')}"`)).toEqual(['Supabase service_role key']);
    expect(findSecrets(`const k="${jwt('anon')}"`)).toEqual([]);
  });
  it('finds a provider key by its shape', () => {
    expect(findSecrets(`x="${'sk_' + 'live_'}${'a1'.repeat(20)}"`)).toEqual(['Paystack secret key']);
  });
  it('finds the exact value of a server-only setting, and ignores short ones', () => {
    const env = { CRON_SECRET: 'long-random-value-1', GROQ_API_KEY: 'test' };
    expect(findSecrets('a long-random-value-1 b test', env)).toEqual(['CRON_SECRET']);
  });
  it('finds a server secret saved only under a VITE_ name', () => {
    expect(findSecrets('a long-random-value-1 b', { VITE_CRON_SECRET: 'long-random-value-1' })).toEqual(['VITE_CRON_SECRET']);
  });
});
