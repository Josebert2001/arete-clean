import * as Sentry from '@sentry/react';
import { NO_PERSONAL_DATA, scrubBreadcrumb, scrubEvent } from '../utils/sentryPrivacy';

// The free plan allows 5,000 errors a month for every student together, so one
// phone stuck in a crash loop must not be able to use them up.
const MAX_EVENTS_PER_VISIT = 10;

export const monitoringEnabled = () => Boolean(import.meta.env.VITE_SENTRY_DSN);

export function createBeforeSend(max = MAX_EVENTS_PER_VISIT) {
  let sent = 0;
  return (event) => {
    if (sent >= max) return null;
    sent += 1;
    return scrubEvent(event);
  };
}

// Initialises Sentry error monitoring for the browser app. Like the AI features,
// this degrades gracefully: with no VITE_SENTRY_DSN set (local dev, or before the
// project is configured) it is a no-op, so nothing is sent and nothing breaks.
//
// Errors only — performance tracing is intentionally left off to stay within the
// Sentry free-tier quota. Add `tracesSampleRate` + browserTracingIntegration here
// later if you want transaction/perf data.
export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    // We have signed-in students: see utils/sentryPrivacy.js.
    dataCollection: NO_PERSONAL_DATA,
    beforeSend: createBeforeSend(),
    beforeBreadcrumb: scrubBreadcrumb,
    // The SDK otherwise rewrites the browser's own "Failed to fetch" message.
    enhanceFetchErrorMessages: false,
    // A dropped campus connection or a browser extension is not a fault in Areté.
    ignoreErrors: ['Failed to fetch', 'NetworkError when attempting', 'Load failed', 'ResizeObserver loop', /^AbortError/],
    denyUrls: [/^(chrome|moz|safari(-web)?)-extension:/],
  });
}

/** Sends one harmless alert, so an admin can prove alerts reach their inbox. */
export async function sendTestAlert() {
  Sentry.captureException(new Error(`Test alert from the admin page, ${new Date().toISOString()}`), { tags: { test: 'true' } });
  return Sentry.flush(5000);
}
