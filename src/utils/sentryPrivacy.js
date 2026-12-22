// What an error report is allowed to carry. Shared by the browser
// (src/lib/sentry.js) and the serverless functions (api/_lib/sentry.js).
//
// WHY THIS IS SPELLED OUT: Sentry SDK v11 removed `sendDefaultPii` and collects
// EVERYTHING unless told otherwise — request and response bodies (a student's
// tutor messages), headers and cookies (their session), local variables and
// database rows. The privacy policy promises "error details (not your personal
// messages)", so every category is switched off here by name. After a Sentry
// major upgrade, check its migration guide for new categories.
//
// Leaf module with no imports, so both sides can load it.
export const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  // Browser and phone model only — the first thing needed to reproduce a crash.
  httpHeaders: { request: { allow: ['user-agent'] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

// The sign-in return trip carries a code or token in the query or the fragment.
export const stripUrl = (url) => (typeof url === 'string' ? url.replace(/[?#].*$/s, '') : url);

/** Removes emails, tokens, keys, reg numbers and URL queries from free text. */
export function redactText(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/(https?:\/\/[^\s?#"'<>]+)[?#][^\s"'<>]*/g, '$1')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
    .replace(/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]*)?/g, '[token]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [token]')
    .replace(/\b(?:sb_secret_|sbp_|sk_live_|sk_test_|sk-or-|gsk_|AIza|GOCSPX-)[\w-]+/g, '[key]')
    .replace(/\b\d{2}\/[A-Z]{2,4}\/[A-Z]{2,4}\/\d{2,5}\b/gi, '[reg number]');
}

/** Second layer behind NO_PERSONAL_DATA: runs on every event before it is sent. */
export function scrubEvent(event) {
  delete event.user;
  delete event.server_name;
  // A thrown plain object (a Supabase error) arrives whole in here, including
  // `details`, which quotes the row that failed.
  if (event.extra) delete event.extra.__serialized__;
  if (event.request) {
    const { method, url, headers } = event.request;
    const agent = headers?.['User-Agent'] ?? headers?.['user-agent'];
    event.request = { method, url: stripUrl(url), ...(agent && { headers: { 'User-Agent': agent } }) };
  }
  if (event.message) event.message = redactText(event.message);
  for (const ex of event.exception?.values ?? []) ex.value = redactText(ex.value);
  event.breadcrumbs = event.breadcrumbs?.map(scrubBreadcrumb).filter(Boolean);
  return event;
}

/** Console output can quote anything, so it is dropped; other steps keep their path only. */
export function scrubBreadcrumb(crumb) {
  if (crumb.category === 'console') return null;
  const data = crumb.data && { ...crumb.data };
  for (const key of ['url', 'from', 'to']) if (data?.[key]) data[key] = stripUrl(data[key]);
  return { ...crumb, ...(crumb.message && { message: redactText(crumb.message) }), ...(data && { data }) };
}
