// The live-site checks, run together against one verified host:
// TLS, http→https redirect, security headers, cookie flags, exposed files.
// Each runs under its own timeout; one failing records a "could not finish"
// note (which never lowers the score) instead of failing the scan.

import { safeRequest } from '../safeFetch.js';
import { checkTls } from './tls.js';
import { analyzeHeaders, analyzeCookies } from './headers.js';
import { checkExposedFiles } from './exposedFiles.js';

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

const failed = (label) => ({ key: 'scan.check_failed', evidence: `The ${label} check could not finish.`, detail: { check: label } });

export async function runSiteChecks(host, { request = safeRequest, tlsCheck = checkTls } = {}) {
  const fetcher = (url, opts) => request(url, { verifiedHost: host, ...opts });
  const origin = `https://${host}`;
  const findings = [];

  const [tlsResult, homeResult, httpResult, exposedResult] = await Promise.allSettled([
    withTimeout(tlsCheck(host), 15000, 'TLS'),
    withTimeout(fetcher(`${origin}/`, { maxBytes: 16 * 1024, timeoutMs: 8000 }), 12000, 'home page'),
    withTimeout(fetcher(`http://${host}/`, { maxBytes: 1024, timeoutMs: 8000, follow: false }), 12000, 'HTTP redirect'),
    withTimeout(checkExposedFiles(origin, fetcher), 25000, 'exposed files'),
  ]);

  if (tlsResult.status === 'fulfilled') findings.push(...tlsResult.value);
  else findings.push(failed('TLS'));

  const httpsWorks = !(tlsResult.status === 'fulfilled' && tlsResult.value.some((f) => f.key === 'tls.no_https'));

  if (homeResult.status === 'fulfilled') {
    const res = homeResult.value;
    if (res.offsiteRedirect) {
      findings.push({ key: 'scan.offsite_redirect', evidence: `The home page redirects to ${res.offsiteRedirect.slice(0, 200)}.` });
    }
    findings.push(...analyzeHeaders(res.headers, { https: httpsWorks }));
    findings.push(...analyzeCookies(res.headers?.['set-cookie'], { https: httpsWorks }));
  } else if (httpsWorks) {
    findings.push(failed('security headers'));
  }

  if (httpsWorks) {
    if (httpResult.status === 'fulfilled') {
      const r = httpResult.value;
      const toHttps = r.status >= 300 && r.status < 400 && /^https:\/\//i.test(r.headers?.location ?? '');
      if (!toHttps) {
        findings.push({ key: 'tls.no_redirect', evidence: `http://${host}/ answered ${r.status ?? 'without a redirect'} instead of redirecting to https://.` });
      }
    }
    // An http:// connection refused outright is fine: nothing is served in plain text.
  }

  if (exposedResult.status === 'fulfilled') findings.push(...exposedResult.value.findings);
  else findings.push(failed('exposed files'));

  return findings;
}
