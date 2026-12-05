// HTTPS / TLS — certificate validity and expiry, and whether TLS 1.0/1.1 are
// still accepted. Connects only to an address resolvePublic() has checked.

import tls from 'node:tls';
import { resolvePublic } from '../safeFetch.js';

const DAY = 24 * 60 * 60 * 1000;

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
      rejectUnauthorized: false,
      ...options,
    }, () => {
      finish({
        ok: true,
        authorized: socket.authorized,
        authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
        protocol: socket.getProtocol(),
        cert: socket.getPeerCertificate(),
      });
    });
    socket.on('error', (err) => finish({ ok: false, error: err.code || err.message }));
    const timer = setTimeout(() => finish({ ok: false, error: 'timeout' }), timeoutMs);
  });
}

/** Pure: turn a successful handshake into findings. */
export function analyzeHandshake(result, now = Date.now()) {
  const out = [];
  const validTo = Date.parse(result.cert?.valid_to ?? '');
  const expired = Number.isFinite(validTo) && validTo < now;
  if (expired) {
    out.push({ key: 'tls.cert_expired', evidence: `The certificate expired on ${new Date(validTo).toISOString().slice(0, 10)}.` });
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
    findings.push({ key: 'tls.legacy_protocol', evidence: `The server completed a ${legacy.protocol} handshake.` });
  }
  return findings;
}
