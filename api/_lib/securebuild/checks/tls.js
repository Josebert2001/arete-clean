// HTTPS / TLS — certificate validity and expiry, and whether TLS 1.0/1.1 are
// still accepted. Connects only to an address resolvePublic() has checked.
//
// Certificates are always validated (Node's default). A certificate problem
// is not a reason to switch validation off: Node rejects the connection with
// a specific code (CERT_HAS_EXPIRED, DEPTH_ZERO_SELF_SIGNED_CERT, …), and that
// code is the finding. Validation happens after the protocol is agreed, so a
// certificate error still proves HTTPS — and, in the legacy probe, that the
// old protocol was accepted.

import tls from 'node:tls';
import { resolvePublic } from '../safeFetch.js';

const DAY = 24 * 60 * 60 * 1000;

// Node / OpenSSL codes that mean "the handshake worked, the certificate did not".
const CERT_ERRORS = new Set([
  'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'CERT_REVOKED', 'CERT_UNTRUSTED', 'CERT_REJECTED',
  'CERT_SIGNATURE_FAILURE', 'CERT_CHAIN_TOO_LONG', 'INVALID_CA', 'PATH_LENGTH_EXCEEDED', 'INVALID_PURPOSE',
  'DEPTH_ZERO_SELF_SIGNED_CERT', 'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_GET_ISSUER_CERT', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_DECRYPT_CERT_SIGNATURE', 'UNABLE_TO_DECODE_ISSUER_PUBLIC_KEY',
  'ERROR_IN_CERT_NOT_BEFORE_FIELD', 'ERROR_IN_CERT_NOT_AFTER_FIELD', 'HOSTNAME_MISMATCH', 'ERR_TLS_CERT_ALTNAME_INVALID',
]);
export const isCertificateError = (code) => CERT_ERRORS.has(code);

/** Pure: a failed strict handshake → the same shape as a successful one, or a real failure. */
export function handshakeFromError(code) {
  return isCertificateError(code)
    ? { ok: true, authorized: false, authorizationError: code, protocol: null, cert: null }
    : { ok: false, error: code };
}

function handshake(address, host, options, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(value);
    };
    const socket = tls.connect({
      host: address.address,
      family: address.family,
      port: 443,
      servername: host,
      ...options,
    }, () => {
      finish({ ok: true, authorized: true, authorizationError: null, protocol: socket.getProtocol(), cert: socket.getPeerCertificate() });
    });
    socket.on('error', (err) => finish(handshakeFromError(err.code || err.message)));
    const timer = setTimeout(() => finish({ ok: false, error: 'timeout' }), timeoutMs);
  });
}

/** Pure: turn a successful handshake into findings. */
export function analyzeHandshake(result, now = Date.now()) {
  const out = [];
  const validTo = Date.parse(result.cert?.valid_to ?? '');
  const expired = (Number.isFinite(validTo) && validTo < now) || result.authorizationError === 'CERT_HAS_EXPIRED';
  if (expired) {
    out.push({
      key: 'tls.cert_expired',
      evidence: Number.isFinite(validTo)
        ? `The certificate expired on ${new Date(validTo).toISOString().slice(0, 10)}.`
        : 'The certificate has expired.',
    });
  } else if (!result.authorized) {
    out.push({ key: 'tls.cert_invalid', evidence: `Certificate problem: ${result.authorizationError ?? 'not trusted'}.` });
  }
  if (!expired && Number.isFinite(validTo) && validTo - now < 21 * DAY) {
    const days = Math.max(0, Math.round((validTo - now) / DAY));
    out.push({ key: 'tls.cert_expiring', evidence: `The certificate expires in ${days} day${days === 1 ? '' : 's'} (${new Date(validTo).toISOString().slice(0, 10)}).` });
  }
  return out;
}

export async function checkTls(host, { timeoutMs = 7000 } = {}) {
  const address = await resolvePublic(host);
  const main = await handshake(address, host, {}, timeoutMs);
  if (!main.ok) {
    return [{ key: 'tls.no_https', evidence: `Could not open an HTTPS connection to ${host} on port 443 (${main.error}).` }];
  }
  const findings = analyzeHandshake(main);

  // Does it still accept TLS 1.0/1.1? OpenSSL refuses those by default, so
  // the client side has to be loosened for this one probe.
  const legacy = await handshake(address, host, {
    minVersion: 'TLSv1', maxVersion: 'TLSv1.1', ciphers: 'DEFAULT@SECLEVEL=0',
  }, timeoutMs);
  if (legacy.ok) {
    findings.push({ key: 'tls.legacy_protocol', evidence: `The server completed a ${legacy.protocol ?? 'TLS 1.0 or 1.1'} handshake.` });
  }
  return findings;
}
