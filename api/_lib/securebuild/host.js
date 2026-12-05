// ============================================================================
//  SecureBuild — target validation and the private-address blocklist.
//  Pure functions, no network: safeFetch.js and verifyOwnership.js call these
//  before and after every DNS lookup, and the tests exercise them directly.
//
//  A scan target must be a public DNS name on port 80/443. IP literals are
//  refused outright: ownership of an address cannot be proved by DNS, and an
//  IP literal is the shortest route to an internal service.
// ============================================================================

import net from 'node:net';

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.lan', '.home', '.corp', '.intranet', '.arpa', '.test', '.invalid', '.example'];

function ipv4ToInt(ip) {
  return ip.split('.').reduce((acc, part) => (acc * 256) + Number(part), 0);
}

function inV4(ip, cidr) {
  const [base, bits] = cidr.split('/');
  const size = 2 ** (32 - Number(bits));
  const start = ipv4ToInt(base);
  const value = ipv4ToInt(ip);
  return value >= start && value < start + size;
}

// Everything that is not ordinary public unicast: private, loopback,
// link-local (incl. the 169.254.169.254 cloud metadata address), CGNAT,
// benchmarking, documentation, multicast and reserved space.
const V4_BLOCKED = [
  '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
  '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16',
  '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4',
];

export function isBlockedIpv4(ip) {
  if (net.isIPv4(ip) === false) return true;
  return V4_BLOCKED.some((cidr) => inV4(ip, cidr));
}

// Expand an IPv6 address to eight 16-bit groups.
function expandV6(ip) {
  let addr = ip.toLowerCase().split('%')[0];
  // Trailing dotted IPv4 (::ffff:1.2.3.4) → two hex groups.
  const v4 = addr.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const n = ipv4ToInt(v4[1]);
    addr = addr.slice(0, -v4[1].length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const [head, tail] = addr.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined ? (tail ? tail.split(':') : []) : [];
  const fill = addr.includes('::') ? new Array(8 - h.length - t.length).fill('0') : [];
  return [...h, ...fill, ...t].map((g) => parseInt(g || '0', 16));
}

function embeddedV4(groups, hi, lo) {
  const n = (groups[hi] * 65536) + groups[lo];
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

export function isBlockedIpv6(ip) {
  if (!net.isIPv6(ip)) return true;
  const g = expandV6(ip);
  if (g.length !== 8 || g.some((x) => Number.isNaN(x))) return true;
  // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible (::a.b.c.d): judge the IPv4.
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) {
    if (g[5] === 0 && g[6] === 0 && g[7] <= 1) return true; // :: and ::1
    return isBlockedIpv4(embeddedV4(g, 6, 7));
  }
  // NAT64 (64:ff9b::/96) carries an IPv4 in the low 32 bits.
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) {
    return isBlockedIpv4(embeddedV4(g, 6, 7));
  }
  // 6to4 (2002::/16) carries an IPv4 in groups 1–2.
  if (g[0] === 0x2002) return isBlockedIpv4(embeddedV4(g, 1, 2));
  // Only global unicast 2000::/3 is reachable on purpose.
  if ((g[0] & 0xe000) !== 0x2000) return true;
  // Teredo 2001::/32, documentation 2001:db8::/32, ORCHID 2001:10::/28.
  if (g[0] === 0x2001 && (g[1] === 0 || g[1] === 0x0db8 || (g[1] & 0xfff0) === 0x0010)) return true;
  return false;
}

export function isBlockedIp(ip) {
  if (net.isIPv4(ip)) return isBlockedIpv4(ip);
  if (net.isIPv6(ip)) return isBlockedIpv6(ip);
  return true;
}

/**
 * Validate a user-supplied URL as a scan target.
 * Returns { ok: true, host, origin, url } or { ok: false, error }.
 */
export function parseTarget(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, error: 'Add your product\'s live URL first.' };
  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, error: 'That does not look like a web address. Use the full URL, e.g. https://example.com.' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, error: 'Only http:// and https:// addresses can be checked.' };
  }
  if (url.username || url.password) {
    return { ok: false, error: 'Remove the username or password from the URL.' };
  }
  if (url.port && url.port !== '443' && url.port !== '80') {
    return { ok: false, error: 'Only the standard web ports (80 and 443) can be checked.' };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (net.isIP(host.replace(/^\[|\]$/g, ''))) {
    return { ok: false, error: 'Use your domain name, not an IP address — ownership is proved through the domain.' };
  }
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(host) || !/[a-z]/.test(host.split('.').pop())) {
    return { ok: false, error: 'That domain name is not valid.' };
  }
  if (host === 'localhost' || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, error: 'That address is not on the public internet, so it cannot be checked.' };
  }
  return { ok: true, host, origin: `https://${host}`, url };
}

// Redirects are only followed within the verified site: the same host, or the
// www./bare twin of it. Anything else is reported, never fetched, because the
// owner has not proved they control it.
export function isSameSite(verifiedHost, nextHost) {
  const a = verifiedHost.toLowerCase();
  const b = nextHost.toLowerCase().replace(/\.$/, '');
  return a === b || `www.${a}` === b || a === `www.${b}`;
}
