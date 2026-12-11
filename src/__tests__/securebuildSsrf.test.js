import { afterEach, describe, expect, it } from 'vitest';
import { isBlockedIp, parseTarget, isSameSite } from '../../api/_lib/securebuild/host.js';
import {
  safeRequest, setResolverForTests, setTransportForTests, BlockedTargetError,
} from '../../api/_lib/securebuild/safeFetch.js';

afterEach(() => {
  setResolverForTests(null);
  setTransportForTests(null);
});

describe('isBlockedIp', () => {
  it.each([
    '10.0.0.1', '10.255.255.255', '172.16.0.1', '172.31.255.254', '192.168.1.1',
    '127.0.0.1', '127.8.9.10', '169.254.169.254', '0.0.0.0', '100.64.0.1',
    '224.0.0.1', '255.255.255.255', '198.18.0.1',
    '::1', '::', 'fe80::1', 'fc00::1', 'fd12:3456::1', 'ff02::1',
    '::ffff:127.0.0.1', '::ffff:10.0.0.1', '::ffff:7f00:1', '64:ff9b::a00:1',
    '2002:a00:1::', '2001:db8::1', '2001::1',
  ])('blocks %s', (ip) => {
    expect(isBlockedIp(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '172.15.255.255', '172.32.0.1', '76.76.21.21', '2606:4700:4700::1111', '::ffff:8.8.8.8'])(
    'allows public %s', (ip) => {
      expect(isBlockedIp(ip)).toBe(false);
    },
  );

  it('blocks anything that is not an IP', () => {
    expect(isBlockedIp('localhost')).toBe(true);
    expect(isBlockedIp('')).toBe(true);
  });
});

describe('parseTarget', () => {
  it('accepts a public https domain', () => {
    const t = parseTarget('https://Shop.Example.ng/path?q=1');
    expect(t.ok).toBe(true);
    expect(t.host).toBe('shop.example.ng');
  });

  it.each([
    ['http://127.0.0.1/'], ['http://2130706433/'], ['http://0x7f.1/'], ['http://[::1]/'],
    ['http://localhost/'], ['https://printer.local/'], ['https://db.internal/'],
    ['ftp://example.com/'], ['file:///etc/passwd'], ['https://user:pw@example.com/'],
    ['https://example.com:6379/'], ['not a url'], [''], [null],
  ])('refuses %s', (raw) => {
    expect(parseTarget(raw).ok).toBe(false);
  });
});

describe('isSameSite', () => {
  it('treats the www twin as the same site and nothing else', () => {
    expect(isSameSite('example.com', 'www.example.com')).toBe(true);
    expect(isSameSite('www.example.com', 'example.com')).toBe(true);
    expect(isSameSite('example.com', 'evil.com')).toBe(false);
    expect(isSameSite('example.com', 'api.example.com')).toBe(false);
  });
});

describe('safeRequest', () => {
  const publicDns = async () => [{ address: '93.184.216.34', family: 4 }];

  it('refuses a host that resolves to a private address', async () => {
    setResolverForTests(async () => [{ address: '10.0.0.5', family: 4 }]);
    let called = false;
    setTransportForTests(async () => { called = true; return { status: 200, headers: {}, body: Buffer.alloc(0) }; });
    await expect(safeRequest('https://example.com/', { verifiedHost: 'example.com' })).rejects.toBeInstanceOf(BlockedTargetError);
    expect(called).toBe(false);
  });

  it('refuses a mixed DNS answer (rebinding setup)', async () => {
    setResolverForTests(async () => [{ address: '93.184.216.34', family: 4 }, { address: '127.0.0.1', family: 4 }]);
    await expect(safeRequest('https://example.com/', { verifiedHost: 'example.com' })).rejects.toThrow(/private or reserved/);
  });

  it('connects to the checked address, not a fresh lookup', async () => {
    setResolverForTests(publicDns);
    let pinned;
    setTransportForTests(async ({ address }) => { pinned = address; return { status: 200, headers: {}, body: Buffer.from('ok') }; });
    await safeRequest('https://example.com/', { verifiedHost: 'example.com' });
    expect(pinned).toEqual({ address: '93.184.216.34', family: 4 });
  });

  it('does not follow a redirect to an internal host', async () => {
    setResolverForTests(publicDns);
    const seen = [];
    setTransportForTests(async ({ url }) => {
      seen.push(url.hostname);
      return { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' }, body: Buffer.alloc(0) };
    });
    const res = await safeRequest('https://example.com/', { verifiedHost: 'example.com' });
    expect(seen).toEqual(['example.com']);
    expect(res.offsiteRedirect).toMatch(/169\.254\.169\.254/);
  });

  it('does not follow a redirect to a same-site name that resolves internally', async () => {
    setResolverForTests(async (host) => (host === 'www.example.com'
      ? [{ address: '192.168.0.10', family: 4 }]
      : [{ address: '93.184.216.34', family: 4 }]));
    setTransportForTests(async () => ({ status: 301, headers: { location: 'https://www.example.com/' }, body: Buffer.alloc(0) }));
    await expect(safeRequest('https://example.com/', { verifiedHost: 'example.com' })).rejects.toThrow(/private or reserved/);
  });

  it('does not fetch an unverified third-party site it is redirected to', async () => {
    setResolverForTests(publicDns);
    const seen = [];
    setTransportForTests(async ({ url }) => {
      seen.push(url.hostname);
      return { status: 302, headers: { location: 'https://other-company.com/' }, body: Buffer.alloc(0) };
    });
    const res = await safeRequest('https://example.com/', { verifiedHost: 'example.com' });
    expect(seen).toEqual(['example.com']);
    expect(res.offsiteRedirect).toBe('https://other-company.com/');
  });

  it('follows http→https on the same site', async () => {
    setResolverForTests(publicDns);
    setTransportForTests(async ({ url }) => (url.protocol === 'http:'
      ? { status: 301, headers: { location: 'https://example.com/' }, body: Buffer.alloc(0) }
      : { status: 200, headers: {}, body: Buffer.from('hi') }));
    const res = await safeRequest('http://example.com/', { verifiedHost: 'example.com' });
    expect(res.status).toBe(200);
    expect(res.redirects).toEqual(['https://example.com/']);
  });

  it('stops a redirect loop', async () => {
    setResolverForTests(publicDns);
    setTransportForTests(async () => ({ status: 302, headers: { location: 'https://example.com/again' }, body: Buffer.alloc(0) }));
    await expect(safeRequest('https://example.com/', { verifiedHost: 'example.com', maxRedirects: 3 })).rejects.toThrow(/Too many redirects/);
  });

  it('reports an unreachable host without crashing', async () => {
    setResolverForTests(async () => { throw new Error('ENOTFOUND'); });
    await expect(safeRequest('https://nowhere-at-all.ng/', { verifiedHost: 'nowhere-at-all.ng' })).rejects.toThrow(/Could not find/);
  });
});
