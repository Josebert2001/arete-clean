// ============================================================================
//  Arete — Server-side Sentry helper for the Vercel serverless functions.
//  Captures errors thrown inside api/* handlers, and the few events that mean
//  "someone is attacking this" or "a protection is off". Like the AI features,
//  it degrades gracefully: with no SENTRY_DSN set it is a no-op.
//
//  Vercel's free plan keeps function logs for one hour, so anything a person
//  must act on has to go through here; console.error alone is lost overnight.
// ============================================================================

import * as Sentry from '@sentry/node';
import { NO_PERSONAL_DATA, scrubBreadcrumb, scrubEvent } from '../../src/utils/sentryPrivacy.js';

const DSN = process.env.SENTRY_DSN;

// Init once per cold start. The globalThis guard keeps a re-imported module from
// double-initialising in a warm/reused Vercel function instance.
if (DSN && !globalThis.__areteSentryInit) {
  Sentry.init({
    dsn: DSN,
    environment: process.env.VERCEL_ENV || 'development',
    // Errors only — no performance tracing, to stay within the free-tier quota.
    tracesSampleRate: 0,
    // Request bodies here are students' messages: see src/utils/sentryPrivacy.js.
    dataCollection: NO_PERSONAL_DATA,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
  globalThis.__areteSentryInit = true;
}

// Serverless functions can be frozen the instant the response ends, so the
// event must be flushed first. waitUntil is Vercel's own way to keep the
// function alive for callers that do not await this. Bounded + best-effort: a
// Sentry hiccup must never delay or break the user-facing response.
function flush() {
  const done = Sentry.flush(2000).catch(() => {});
  globalThis[Symbol.for('@vercel/request-context')]?.get?.()?.waitUntil?.(done);
  return done;
}

// supabase-js returns failures as plain objects. Sent as they are, their
// `details` can quote a student's row, and Sentry titles them all "Object
// captured as exception"; keep the message and code only.
function asError(err) {
  if (err instanceof Error) return err;
  const code = err?.code ? ` (${err.code})` : '';
  return new Error(`${err?.message || (typeof err === 'string' ? err : 'Unknown error')}${code}`);
}

// Report a server-side error to Sentry and flush before the function freezes.
// `tags` (e.g. { route: 'tutor' }) makes errors filterable in the dashboard.
// No-op when SENTRY_DSN is unset, so handlers can call it unconditionally.
export async function captureApiError(err, tags) {
  if (!DSN) return;
  Sentry.captureException(asError(err), tags ? { tags } : undefined);
  await flush();
}

// A warning that needs a person: a forged payment event, a protection that has
// switched itself off, a burst of refused requests. Each name is sent at most
// once an hour per running instance, so an attacker cannot use up the monthly
// quota and hide behind it. Never put an IP, email or user id in `tags`.
const SIGNAL_EVERY_MS = 60 * 60 * 1000;
const lastSignal = new Map();

export async function captureSignal(name, tags) {
  if (!DSN) return;
  const now = Date.now();
  if (now - (lastSignal.get(name) ?? -Infinity) < SIGNAL_EVERY_MS) return;
  lastSignal.set(name, now);
  Sentry.captureMessage(`Security signal: ${name}`, {
    level: 'error',
    tags: { ...tags, signal: name },
    fingerprint: ['security-signal', name],
  });
  await flush();
}

// Tells Sentry a scheduled job ran. Sentry emails when a check-in is late, so
// a job that silently stops is noticed. It also proves daily that SENTRY_DSN works.
export async function captureCronRun(slug, schedule, ok) {
  if (!DSN) return;
  Sentry.captureCheckIn(
    { monitorSlug: slug, status: ok ? 'ok' : 'error' },
    // Vercel's free plan runs a job at any minute within its hour.
    { schedule: { type: 'crontab', value: schedule }, checkinMargin: 90, maxRuntime: 10, timezone: 'Etc/UTC' },
  );
  await flush();
}
