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
