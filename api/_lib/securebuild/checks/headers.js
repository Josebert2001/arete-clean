// Security headers and cookie flags — pure analysis of one HTTP response's
// headers (Node lower-cases header names; set-cookie arrives as an array).
// Returns raw findings: { key, evidence, location?, detail? }.

function header(headers, name) {
  const v = headers?.[name];
  return Array.isArray(v) ? v.join(', ') : (typeof v === 'string' ? v : '');
}

export function analyzeHeaders(headers, { https = true } = {}) {
  const out = [];
  const csp = header(headers, 'content-security-policy');
  const cspReportOnly = header(headers, 'content-security-policy-report-only');

  if (!csp) {
    out.push({
      key: 'headers.csp_missing',
      evidence: cspReportOnly
        ? 'Only Content-Security-Policy-Report-Only is set, so nothing is enforced yet.'
        : 'No Content-Security-Policy header on the home page.',
    });
  }

  if (https) {
    const hsts = header(headers, 'strict-transport-security');
    if (!hsts) {
      out.push({ key: 'headers.hsts_missing', evidence: 'No Strict-Transport-Security header on the HTTPS response.' });
    } else {
      const m = hsts.match(/max-age\s*=\s*"?(\d+)/i);
      const maxAge = m ? Number(m[1]) : 0;
      if (maxAge < 15768000) {
        out.push({ key: 'headers.hsts_short', evidence: `Strict-Transport-Security max-age is ${maxAge} seconds.` });
      }
    }
  }

  const xfo = header(headers, 'x-frame-options');
  if (!xfo && !/frame-ancestors/i.test(csp)) {
    out.push({ key: 'headers.frame_missing', evidence: 'Neither X-Frame-Options nor a CSP frame-ancestors rule is set.' });
  }

  if (!/^\s*nosniff\s*$/i.test(header(headers, 'x-content-type-options'))) {
    out.push({ key: 'headers.nosniff_missing', evidence: 'X-Content-Type-Options is not set to nosniff.' });
  }

  if (!header(headers, 'referrer-policy')) {
    out.push({ key: 'headers.referrer_missing', evidence: 'No Referrer-Policy header.' });
  }

  if (!header(headers, 'permissions-policy')) {
    out.push({ key: 'headers.permissions_missing', evidence: 'No Permissions-Policy header.' });
  }

  const disclosed = [];
  const server = header(headers, 'server');
  if (/\d+\.\d+/.test(server)) disclosed.push(`Server: ${server.slice(0, 80)}`);
  const powered = header(headers, 'x-powered-by');
  if (powered) disclosed.push(`X-Powered-By: ${powered.slice(0, 80)}`);
  const aspnet = header(headers, 'x-aspnet-version');
  if (aspnet) disclosed.push(`X-AspNet-Version: ${aspnet.slice(0, 40)}`);
  if (disclosed.length) {
    out.push({ key: 'headers.version_disclosure', evidence: disclosed.join(' · ') });
  }

  return out;
}

/** Parse one Set-Cookie line into { name, attrs:Set<lowercase attribute names>, sameSite }. */
export function parseSetCookie(line) {
  const parts = String(line).split(';').map((p) => p.trim()).filter(Boolean);
  const first = parts.shift() ?? '';
  const name = first.split('=')[0].trim().slice(0, 80);
  const attrs = new Set();
  let sameSite = null;
  for (const p of parts) {
    const [k, v] = p.split('=');
    const key = k.trim().toLowerCase();
    attrs.add(key);
    if (key === 'samesite') sameSite = (v ?? '').trim().toLowerCase();
  }
  return { name, attrs, sameSite };
}

// Only the cookie NAME ever reaches a finding. Values are never read past the
// '=' and never stored: a session cookie value is a credential.
export function analyzeCookies(setCookie, { https = true } = {}) {
  const lines = Array.isArray(setCookie) ? setCookie : (setCookie ? [setCookie] : []);
  const noSecure = [];
  const noHttpOnly = [];
  const noSameSite = [];
  for (const line of lines.slice(0, 50)) {
    const c = parseSetCookie(line);
    if (!c.name) continue;
    if (https && !c.attrs.has('secure')) noSecure.push(c.name);
    if (!c.attrs.has('httponly')) noHttpOnly.push(c.name);
    if (!c.sameSite) noSameSite.push(c.name);
  }
  const out = [];
  const list = (names) => [...new Set(names)].slice(0, 10).join(', ');
  if (noSecure.length) out.push({ key: 'cookies.no_secure', evidence: `Cookies without Secure: ${list(noSecure)}`, detail: { cookies: [...new Set(noSecure)].slice(0, 10) } });
  if (noHttpOnly.length) out.push({ key: 'cookies.no_httponly', evidence: `Cookies without HttpOnly: ${list(noHttpOnly)}`, detail: { cookies: [...new Set(noHttpOnly)].slice(0, 10) } });
  if (noSameSite.length) out.push({ key: 'cookies.no_samesite', evidence: `Cookies without SameSite: ${list(noSameSite)}`, detail: { cookies: [...new Set(noSameSite)].slice(0, 10) } });
  return out;
}
