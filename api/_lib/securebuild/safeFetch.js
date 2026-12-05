// ============================================================================
//  SecureBuild — the only way the scanner talks to a builder's server.
//
//  SSRF defence, in order, for every request INCLUDING each redirect hop:
//    1. parseTarget(): public DNS name, http/https, port 80/443, no IP literal
//    2. resolve the name; refuse if ANY address is private or reserved
//       (a mixed answer is the classic DNS-rebinding setup)
//    3. connect to the address we checked, not a second lookup, by handing
//       the request a `lookup` that returns it — so the name cannot re-resolve
//       to 127.0.0.1 between the check and the connection
//    4. redirects are followed by hand, re-running 1–3, and only within the
//       verified site (isSameSite); anything else is reported, never fetched
//    5. hard caps on time, bytes read and redirect count
//
//  Certificates are validated, as Node does by default. The ownership check
//  reads a file over this connection, and an unvalidated one could be forged
//  in transit. A site with a broken certificate gets that reported by the TLS
//  check; its header and exposed-file checks then record "could not finish".
// ============================================================================

import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isBlockedIp, isSameSite, parseTarget } from './host.js';

export const USER_AGENT = 'AreteSecureBuild/1.0 (+https://aretecyb.tech/securebuild; passive checks, owner-verified)';

export class BlockedTargetError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BlockedTargetError';
  }
}

// Injectable for tests: (host) => Promise<Array<{ address, family }>>
let resolver = (host) => dns.lookup(host, { all: true, verbatim: true });
export function setResolverForTests(fn) { resolver = fn ?? ((host) => dns.lookup(host, { all: true, verbatim: true })); }

/** Resolve a host and return one checked public address, or throw. */
export async function resolvePublic(host) {
  let addresses;
  try {
    addresses = await resolver(host);
  } catch {
    throw new BlockedTargetError(`Could not find ${host} in DNS. Check the address is live.`);
  }
  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new BlockedTargetError(`Could not find ${host} in DNS. Check the address is live.`);
  }
  const blocked = addresses.find((a) => isBlockedIp(a.address));
  if (blocked) {
    throw new BlockedTargetError(`${host} points to a private or reserved address, so it cannot be checked.`);
  }
  // Prefer IPv4: serverless egress is not guaranteed to have IPv6.
  return addresses.find((a) => a.family === 4) ?? addresses[0];
}

// Injectable transport for tests: ({ url, address, method, headers, timeoutMs, maxBytes }) => Promise<{ status, headers, body }>
let transport = nodeTransport;
export function setTransportForTests(fn) { transport = fn ?? nodeTransport; }

export function nodeTransport({ url, address, method, headers, timeoutMs, maxBytes }) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const pinnedLookup = (_host, opts, cb) => {
      if (opts && opts.all) cb(null, [{ address: address.address, family: address.family }]);
      else cb(null, address.address, address.family);
    };
    const req = lib.request({
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: `${url.pathname}${url.search}`,
      method,
      headers: { 'User-Agent': USER_AGENT, Accept: '*/*', ...headers },
      lookup: pinnedLookup,
      // Certificates are validated (Node's default): a forged connection must
      // not be able to answer an ownership check. A site whose certificate is
      // broken gets that reported by the TLS check instead.
      servername: url.hostname,
      agent: false,
      timeout: timeoutMs,
    }, (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        if (size >= maxBytes) return;
        const room = maxBytes - size;
        chunks.push(chunk.length > room ? chunk.subarray(0, room) : chunk);
        size += Math.min(chunk.length, room);
        if (size >= maxBytes) res.destroy();
      });
      const done = () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) });
      res.on('end', done);
      res.on('close', done);
      res.on('error', () => done());
    });
    const timer = setTimeout(() => req.destroy(new Error('timeout')), timeoutMs);
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (err) => { clearTimeout(timer); reject(err); });
    req.on('close', () => clearTimeout(timer));
    req.end();
  });
}

/**
 * GET/HEAD a URL on a verified site.
 * @returns {Promise<{ status, headers, body: Buffer, finalUrl: string, redirects: string[], offsiteRedirect: string|null }>}
 */
export async function safeRequest(rawUrl, {
  verifiedHost,
  method = 'GET',
  headers = {},
  timeoutMs = 8000,
  maxBytes = 64 * 1024,
  maxRedirects = 5,
  // false: answer with the first response, redirect or not (still SSRF-checked).
  follow = true,
} = {}) {
  let current = rawUrl;
  const redirects = [];
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const target = parseTarget(current);
    if (!target.ok) throw new BlockedTargetError(target.error);
    if (verifiedHost && !isSameSite(verifiedHost, target.host)) {
      throw new BlockedTargetError(`${target.host} is not the verified site.`);
    }
    const address = await resolvePublic(target.host);
    const res = await transport({ url: target.url, address, method, headers, timeoutMs, maxBytes });
    const location = res.headers?.location;
    if (!follow) return { ...res, finalUrl: target.url.toString(), redirects, offsiteRedirect: null };
    if (res.status >= 300 && res.status < 400 && location) {
      let next;
      try {
        next = new URL(location, target.url).toString();
      } catch {
        return { ...res, finalUrl: target.url.toString(), redirects, offsiteRedirect: null };
      }
      const nextTarget = parseTarget(next);
      if (!nextTarget.ok || (verifiedHost && !isSameSite(verifiedHost, nextTarget.host))) {
        // Report where it wanted to go; do not go there.
        return { ...res, finalUrl: target.url.toString(), redirects, offsiteRedirect: next };
      }
      redirects.push(next);
      current = next;
      continue;
    }
    return { ...res, finalUrl: target.url.toString(), redirects, offsiteRedirect: null };
  }
  throw new BlockedTargetError('Too many redirects.');
}
