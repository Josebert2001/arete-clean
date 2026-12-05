// ============================================================================
//  SecureBuild — prove a builder controls the host before anything scans it.
//
//  Two ways, either is enough:
//    dns   a TXT record "arete-verify=<token>" on the host itself, or on
//          _arete-verify.<host> (needed when the host is a CNAME, e.g. a
//          Vercel or Netlify subdomain, which cannot carry other records)
//    file  https://<host>/.well-known/arete-verify.txt containing the token
//
//  The token is per project and changes whenever the project's URL changes
//  (trigger in 20261205000000_securebuild.sql). The scan handler calls this
//  again before every scan, so proof lapses when the record is removed.
// ============================================================================

import dns from 'node:dns/promises';
import { safeRequest } from './safeFetch.js';
import { isCertificateError } from './checks/tls.js';

export const VERIFY_PATH = '/.well-known/arete-verify.txt';
export const TXT_PREFIX = 'arete-verify=';

let txtResolver = (name) => dns.resolveTxt(name);
export function setTxtResolverForTests(fn) { txtResolver = fn ?? ((name) => dns.resolveTxt(name)); }

const TOKEN_RE = /^[a-f0-9]{32}$/;

export function txtRecordFor(token) {
  return `${TXT_PREFIX}${token}`;
}

/** True when any TXT string on the host or its _arete-verify label carries the token. */
export async function checkDns(host, token) {
  if (!TOKEN_RE.test(token)) return { ok: false, detail: 'Invalid token.' };
  const want = txtRecordFor(token);
  for (const name of [host, `_arete-verify.${host}`]) {
    try {
      const records = await txtResolver(name);
      // A TXT record may arrive split into 255-byte chunks; join each record.
      if (records.some((chunks) => (Array.isArray(chunks) ? chunks.join('') : String(chunks)).trim() === want)) {
        return { ok: true, detail: `Found the TXT record on ${name}.` };
      }
    } catch {
      // NXDOMAIN / no TXT on this label: try the next one.
    }
  }
  return { ok: false, detail: `No TXT record "${want}" on ${host} or _arete-verify.${host} yet. DNS changes can take a few minutes.` };
}

/** True when the well-known file on the host carries the token. */
export async function checkFile(host, token) {
  if (!TOKEN_RE.test(token)) return { ok: false, detail: 'Invalid token.' };
  try {
    const res = await safeRequest(`https://${host}${VERIFY_PATH}`, {
      verifiedHost: host,
      maxBytes: 1024,
      timeoutMs: 6000,
      maxRedirects: 2,
    });
    if (res.status !== 200) {
      return { ok: false, detail: `https://${host}${VERIFY_PATH} answered ${res.status}, not 200.` };
    }
    const text = res.body.toString('utf8').trim();
    const lines = text.split(/\r?\n/).map((l) => l.trim());
    if (lines.includes(token) || lines.includes(txtRecordFor(token))) {
      return { ok: true, detail: `Found the token at ${VERIFY_PATH}.` };
    }
    return { ok: false, detail: `${VERIFY_PATH} exists but does not contain this project's token.` };
  } catch (err) {
    if (err?.name === 'BlockedTargetError') return { ok: false, detail: err.message };
    if (isCertificateError(err?.code)) {
      return { ok: false, detail: `https://${host} has an HTTPS certificate problem (${err.code}). Fix the certificate, or verify with the DNS record instead.` };
    }
    return { ok: false, detail: `Could not fetch https://${host}${VERIFY_PATH}.` };
  }
}

/** Try the requested method, or both. */
export async function verifyOwnership(host, token, method = 'any') {
  const attempts = [];
  if (method === 'dns' || method === 'any') {
    const r = await checkDns(host, token);
    attempts.push({ method: 'dns', ...r });
    if (r.ok) return { verified: true, method: 'dns', attempts };
  }
  if (method === 'file' || method === 'any') {
    const r = await checkFile(host, token);
    attempts.push({ method: 'file', ...r });
    if (r.ok) return { verified: true, method: 'file', attempts };
  }
  return { verified: false, method: null, attempts };
}
