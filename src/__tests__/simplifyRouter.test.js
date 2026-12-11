import { describe, expect, it, vi } from 'vitest';

// api/simplify.js serves two features from one Vercel function (Hobby caps a
// deployment at 12). The body's `action` picks Key points; anything else is
// Simplify. Each must keep its own messages and limits.
vi.mock('../../api/_lib/supabase.js', () => ({ getStudentFromRequest: async () => null }));
vi.mock('../../api/_lib/sentry.js', () => ({ captureApiError: vi.fn() }));

const { default: handler } = await import('../../api/simplify.js');

function response() {
  return {
    headers: {}, code: 200, body: undefined,
    setHeader(key, value) { this.headers[key] = value; return this; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
    end() { return this; },
  };
}

function request(body, ip) {
  return { method: 'POST', body, headers: { 'x-forwarded-for': ip }, socket: { remoteAddress: ip } };
}

describe('api/simplify.js router', () => {
  it('sends action "summarize" to Key points', async () => {
    const res = response();
    await handler(request({ action: 'summarize', text: 'x' }, '10.0.0.1'), res);
    expect(res.code).toBe(401);
    expect(res.body.error).toMatch(/Key points/);
  });

  it('keeps Simplify as the default', async () => {
    const res = response();
    await handler(request({ text: 'x' }, '10.0.0.2'), res);
    expect(res.code).toBe(401);
    expect(res.body.error).toMatch(/Simplify/);
  });

  it('answers the availability probe for either feature', async () => {
    const res = response();
    await handler(request({ probe: true }, '10.0.0.3'), res);
    expect(res.code).toBe(200);
    expect(typeof res.body.configured).toBe('boolean');
  });
});
