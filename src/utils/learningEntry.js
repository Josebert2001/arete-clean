// Fixed destinations only: never turn a query parameter into an open redirect.
const KEY = 'arete-learning-entry';
export const SECURITY_SIGN_IN = '/signin?learn=cybersecurity';
export const SECURITY_START = '/tracks/security';
export const CAREER_SIGN_IN = '/signin?learn=career';
export const CAREER_START = '/career';
export const SECUREBUILD_SIGN_IN = '/signin?learn=securebuild';
export const SECUREBUILD_START = '/securebuild/start';

// Where RequireAuth sends a signed-out visitor. The SecureBuild builder pages
// get the builder sign-up; the student auditor and admin pages do not, or a
// student following an auditor link would be put through the builder's
// questions and land on /securebuild/start. Those two go to the plain sign-in,
// and lastLocation.js resumes them afterwards (same device).
export function signInPathFor(pathname) {
  if (/^\/securebuild\/(auditors|admin)(\/|$)/.test(pathname)) return '/signin';
  if (pathname.startsWith('/securebuild')) return SECUREBUILD_SIGN_IN;
  if (pathname === '/career' || pathname === '/career-quiz' || pathname.startsWith('/career/')) return CAREER_SIGN_IN;
  return '/signin';
}

export function signInEntryQuery(entry) {
  if (entry === 'career') return '?learn=career';
  if (entry === 'securebuild') return '?learn=securebuild';
  return entry === true || entry === 'cybersecurity' ? '?learn=cybersecurity' : '';
}

export function rememberCareerEntry(search) {
  if (new URLSearchParams(search).get('learn') !== 'career') return;
  try { sessionStorage.setItem(KEY, 'career'); } catch { /* optional browser storage */ }
}

export function hasCareerEntry() {
  try { return sessionStorage.getItem(KEY) === 'career'; } catch { return false; }
}

export function rememberSecureBuildEntry(search) {
  if (new URLSearchParams(search).get('learn') !== 'securebuild') return;
  try { sessionStorage.setItem(KEY, 'securebuild'); } catch { /* optional browser storage */ }
}

export function hasSecureBuildEntry() {
  try { return sessionStorage.getItem(KEY) === 'securebuild'; } catch { return false; }
}

export function rememberSecurityEntry(search) {
  if (new URLSearchParams(search).get('learn') !== 'cybersecurity') return;
  try { sessionStorage.setItem(KEY, 'cybersecurity'); } catch { /* optional browser storage */ }
}

export function hasSecurityEntry() {
  try { return sessionStorage.getItem(KEY) === 'cybersecurity'; } catch { return false; }
}

export function clearSecurityEntry() {
  try { sessionStorage.removeItem(KEY); } catch { /* optional browser storage */ }
}
