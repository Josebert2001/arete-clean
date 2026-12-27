import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Supabase answers 402 when a project is over its plan's limits and 540 when it
// is paused. supabase-js reads either as "this session was rejected" and deletes
// it, which would sign out every student and hide notes that need no database.
// Reported as 503, it is a temporary outage and the session is kept.
export async function outageAwareFetch(input, init) {
  const res = await fetch(input, init);
  if (res.status !== 402 && res.status !== 540) return res;
  return new Response(await res.text(), { status: 503, headers: res.headers });
}

// PKCE flow: OAuth returns a short-lived ?code= that the client exchanges for
// tokens behind the scenes, so the access/refresh tokens never appear in the
// URL fragment (address bar, history, logs). detectSessionInUrl (default true)
// performs the exchange automatically on the /signin redirect.
export const supabase = (url && key)
  ? createClient(url, key, { auth: { flowType: 'pkce' }, global: { fetch: outageAwareFetch } })
  : null;
export const isConfigured = Boolean(url && key);

/**
 * The student whose session could not be refreshed because the account server is
 * unreachable (no network, paused, over a limit), or null when the session is
 * really gone. For deciding what to SHOW only: there is no valid token, so the
 * database and /api/* still refuse everything.
 */
export function userDuringOutage(error) {
  return isAuthRetryableFetchError(error) ? storedUser() : null;
}

/** The student named in this browser's stored session, valid or not. */
export function storedUser() {
  if (!url) return null;
  try {
    // The key supabase-js uses by default.
    const key = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
    const user = JSON.parse(localStorage.getItem(key))?.user;
    return user?.id ? user : null;
  } catch {
    return null; // storage blocked or unreadable: same as signed out
  }
}

// Current session token for authenticating /api/* calls; null when signed out.
// getSession() refreshes an expired token automatically.
export async function getAccessToken() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

// Spread into the headers of an /api/* fetch. Returns {} when signed out rather
// than throwing: the endpoints that require sign-in answer 401 with a message
// the caller already surfaces, and the availability probes are deliberately
// anonymous. Every AI/code-run endpoint requires this header — see the auth
// gates in api/tutor.js and its siblings.
export async function authHeaders() {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ── Second sign-in step (admins) ────────────────────────────────────────────
// Supabase Auth's authenticator-app factors. A session that has entered a code
// carries `aal: 'aal2'` in its token, which is what is_admin() asks for in the
// database (migration 20261223000000). Used by components/SecondStep.jsx only.
// Each function throws the Supabase error, so the caller must show it.
function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

/** { passed, devices }: has this session entered a code, and which verified devices exist. */
export async function getSecondStep() {
  // listFactors() asks the server, so a device added or removed elsewhere shows.
  const { all } = unwrap(await supabase.auth.mfa.listFactors());
  const { currentLevel } = unwrap(await supabase.auth.mfa.getAuthenticatorAssuranceLevel());
  return {
    passed: currentLevel === 'aal2',
    devices: all.filter((f) => f.factor_type === 'totp' && f.status === 'verified'),
  };
}

/** Start adding a device. Returns { id, qrCode, secret } to show once. */
export async function startSecondStepDevice(name) {
  // A setup that was abandoned leaves an unverified device behind. Clear those
  // first: they count towards the limit of ten and hold on to their name.
  const { all } = unwrap(await supabase.auth.mfa.listFactors());
  for (const f of all.filter((x) => x.factor_type === 'totp' && x.status === 'unverified')) {
    unwrap(await supabase.auth.mfa.unenroll({ factorId: f.id }));
  }
  const data = unwrap(await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: name, issuer: 'Areté' }));
  return { id: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Check a six-digit code. Finishes adding a device, or passes the step with it. */
export async function verifySecondStep(deviceId, code) {
  unwrap(await supabase.auth.mfa.challengeAndVerify({ factorId: deviceId, code }));
}

export async function removeSecondStepDevice(deviceId) {
  unwrap(await supabase.auth.mfa.unenroll({ factorId: deviceId }));
}
