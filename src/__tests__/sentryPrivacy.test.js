import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Sentry from '@sentry/node';
import { NO_PERSONAL_DATA, redactText, scrubBreadcrumb, scrubEvent } from '../utils/sentryPrivacy';
import { createBeforeSend } from '../lib/sentry';

describe('what an error report may carry', () => {
  it('names and switches off every category the installed SDK can collect', () => {
    // SDK v11 collects any category left out, so a new one must fail here.
    const client = new Sentry.NodeClient({
      dsn: 'https://k@o1.ingest.sentry.io/1', integrations: [], stackParser: () => [],
      transport: () => ({ send: async () => ({}), flush: async () => true }),
    });
    const categories = Object.keys(client.getDataCollectionOptions()).filter((k) => k !== 'frameContextLines');
    expect(categories.length).toBeGreaterThan(5);
    expect(Object.keys(NO_PERSONAL_DATA).sort()).toEqual(categories.sort());
  });

  it('removes the student, their request and quoted rows from an event', () => {
    const event = scrubEvent({
      user: { email: 'ada@uniuyo.edu.ng', ip_address: '192.0.2.1' },
      request: {
        method: 'POST', url: 'https://x.ng/signin?code=abc#access_token=def', data: '{"message":"private"}',
        headers: { Authorization: 'Bearer abc', 'User-Agent': 'Phone' }, cookies: { a: 'b' },
      },
      extra: { __serialized__: { details: 'Key (email)=(ada@uniuyo.edu.ng)' }, slug: 'cyb-224' },
      exception: { values: [{ value: 'No row for ada@uniuyo.edu.ng (21/SC/CO/1234)' }] },
      breadcrumbs: [{ category: 'console', message: 'secret' }, { category: 'navigation', data: { to: '/signin?code=abc' } }],
    });
    expect(JSON.stringify(event)).not.toMatch(/uniuyo|192\.0|private|abc|access_token|1234|secret/);
    expect(event.request).toEqual({ method: 'POST', url: 'https://x.ng/signin', headers: { 'User-Agent': 'Phone' } });
    expect(event.extra).toEqual({ slug: 'cyb-224' });
  });

  it('redacts tokens and keys but leaves an ordinary message alone', () => {
    expect(redactText('Bearer eyJhbGciOi.eyJzdWIi.sig')).not.toContain('eyJ');
    expect(redactText('bad key gsk_abc123')).toBe('bad key [key]');
    expect(redactText('GET https://a.co/x?token=1 failed')).toBe('GET https://a.co/x failed');
    expect(redactText('Cannot read properties of undefined')).toBe('Cannot read properties of undefined');
  });

  it('keeps useful steps with their path only', () => {
    expect(scrubBreadcrumb({ category: 'fetch', data: { url: '/api/tutor?x=1', status_code: 500 } }))
      .toEqual({ category: 'fetch', data: { url: '/api/tutor', status_code: 500 } });
  });

  it('stops one crash loop from using up the shared monthly allowance', () => {
    const send = createBeforeSend(2);
    expect([send({}), send({}), send({})].map(Boolean)).toEqual([true, true, false]);
  });
});

describe('server signals', () => {
  beforeEach(() => { vi.resetModules(); vi.unstubAllEnvs(); vi.doUnmock('@sentry/node'); });

  async function load(dsn) {
    vi.stubEnv('SENTRY_DSN', dsn);
    globalThis.__areteSentryInit = false;
    const sdk = { init: vi.fn(), captureException: vi.fn(), captureMessage: vi.fn(), captureCheckIn: vi.fn(), flush: vi.fn(async () => true) };
    vi.doMock('@sentry/node', () => sdk);
    return { sdk, api: await import('../../api/_lib/sentry.js') };
  }

  it('does nothing without a DSN', async () => {
    const { sdk, api } = await load('');
    await api.captureSignal('x');
    await api.captureApiError(new Error('x'));
    await api.captureCronRun('job', '0 3 * * *', true);
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.flush).not.toHaveBeenCalled();
  });

  it('sends each signal once an hour, so an attacker cannot spend the quota', async () => {
    const { sdk, api } = await load('https://k@o1.ingest.sentry.io/1');
    await api.captureSignal('paystack-bad-signature');
    await api.captureSignal('paystack-bad-signature');
    await api.captureSignal('cron-bad-secret');
    expect(sdk.captureMessage).toHaveBeenCalledTimes(2);
  });

  it('turns a Supabase error object into a titled error without its row details', async () => {
    const { sdk, api } = await load('https://k@o1.ingest.sentry.io/1');
    await api.captureApiError({ message: 'duplicate key', code: '23505', details: 'Key (email)=(ada@x.ng)' }, { route: 'extract' });
    const [err] = sdk.captureException.mock.calls[0];
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('duplicate key (23505)');
  });

  it('raises one signal when refusals on a route come in a burst', async () => {
    const { sdk } = await load('https://k@o1.ingest.sentry.io/1');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { logRequest } = await import('../../api/_lib/request-policy.js');
    const req = { method: 'POST', headers: { 'x-real-ip': '192.0.2.9' } };
    for (let i = 0; i < 39; i += 1) logRequest(req, 'tutor');
    await new Promise((r) => setTimeout(r, 20));
    expect(sdk.captureMessage).not.toHaveBeenCalled();
    for (let i = 0; i < 30; i += 1) logRequest(req, 'tutor');
    await vi.waitFor(() => expect(sdk.captureMessage).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(sdk.captureMessage.mock.calls)).not.toContain('192.0.2.9');
    log.mockRestore();
  });
});
