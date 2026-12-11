import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkDns, checkFile, verifyOwnership, setTxtResolverForTests, txtRecordFor,
} from '../../api/_lib/securebuild/verifyOwnership.js';
import { setResolverForTests, setTransportForTests } from '../../api/_lib/securebuild/safeFetch.js';

const TOKEN = '0123456789abcdef0123456789abcdef';

afterEach(() => {
  setTxtResolverForTests(null);
  setResolverForTests(null);
  setTransportForTests(null);
});

describe('DNS verification', () => {
  it('accepts the TXT record on the host', async () => {
    setTxtResolverForTests(async (name) => (name === 'example.com' ? [['v=spf1 -all'], [txtRecordFor(TOKEN)]] : []));
    expect((await checkDns('example.com', TOKEN)).ok).toBe(true);
  });

  it('accepts the TXT record on _arete-verify.<host> (for CNAME hosts)', async () => {
    setTxtResolverForTests(async (name) => {
      if (name === 'app.example.com') throw Object.assign(new Error('ENODATA'), { code: 'ENODATA' });
      if (name === '_arete-verify.app.example.com') return [[txtRecordFor(TOKEN)]];
      return [];
    });
    expect((await checkDns('app.example.com', TOKEN)).ok).toBe(true);
  });

  it('joins a record split into chunks', async () => {
    const rec = txtRecordFor(TOKEN);
    setTxtResolverForTests(async () => [[rec.slice(0, 10), rec.slice(10)]]);
    expect((await checkDns('example.com', TOKEN)).ok).toBe(true);
  });

  it('refuses another project\'s token', async () => {
    setTxtResolverForTests(async () => [[txtRecordFor('f'.repeat(32))]]);
    expect((await checkDns('example.com', TOKEN)).ok).toBe(false);
  });
});

describe('file verification', () => {
  beforeEach(() => {
    setResolverForTests(async () => [{ address: '93.184.216.34', family: 4 }]);
  });

  it('accepts the token in /.well-known/arete-verify.txt', async () => {
    const transport = vi.fn(async ({ url }) => {
      expect(url.pathname).toBe('/.well-known/arete-verify.txt');
      return { status: 200, headers: {}, body: Buffer.from(`${TOKEN}\n`) };
    });
    setTransportForTests(transport);
    expect((await checkFile('example.com', TOKEN)).ok).toBe(true);
  });

  it('refuses a 404 and a file with the wrong token', async () => {
    setTransportForTests(async () => ({ status: 404, headers: {}, body: Buffer.from('not found') }));
    expect((await checkFile('example.com', TOKEN)).ok).toBe(false);
    setTransportForTests(async () => ({ status: 200, headers: {}, body: Buffer.from('<html>home page</html>') }));
    expect((await checkFile('example.com', TOKEN)).ok).toBe(false);
  });

  it('never reaches a host that resolves privately', async () => {
    setResolverForTests(async () => [{ address: '127.0.0.1', family: 4 }]);
    const transport = vi.fn();
    setTransportForTests(transport);
    const r = await checkFile('example.com', TOKEN);
    expect(r.ok).toBe(false);
    expect(transport).not.toHaveBeenCalled();
  });
});

describe('verifyOwnership', () => {
  it('reports both attempts when neither method works', async () => {
    setTxtResolverForTests(async () => []);
    setResolverForTests(async () => [{ address: '93.184.216.34', family: 4 }]);
    setTransportForTests(async () => ({ status: 404, headers: {}, body: Buffer.alloc(0) }));
    const r = await verifyOwnership('example.com', TOKEN);
    expect(r.verified).toBe(false);
    expect(r.attempts.map((a) => a.method)).toEqual(['dns', 'file']);
  });

  it('stops at DNS when it succeeds', async () => {
    setTxtResolverForTests(async () => [[txtRecordFor(TOKEN)]]);
    const transport = vi.fn();
    setTransportForTests(transport);
    const r = await verifyOwnership('example.com', TOKEN);
    expect(r).toMatchObject({ verified: true, method: 'dns' });
    expect(transport).not.toHaveBeenCalled();
  });
});

describe('a failed check says whether it is sure', () => {
  const dnsError = (code) => Object.assign(new Error(code), { code });

  it('is sure when the resolver says there is no record', async () => {
    setTxtResolverForTests(async () => { throw dnsError('ENODATA'); });
    expect(await checkDns('example.com', TOKEN)).toMatchObject({ ok: false, uncertain: false });
    setTxtResolverForTests(async () => [['v=spf1 -all']]);
    expect(await checkDns('example.com', TOKEN)).toMatchObject({ ok: false, uncertain: false });
  });

  it('is not sure when the resolver times out or fails', async () => {
    setTxtResolverForTests(async () => { throw dnsError('ETIMEOUT'); });
    expect(await checkDns('example.com', TOKEN)).toMatchObject({ ok: false, uncertain: true });
    setTxtResolverForTests(async () => { throw dnsError('ESERVFAIL'); });
    const r = await verifyOwnership('example.com', TOKEN, 'dns');
    expect(r).toMatchObject({ verified: false, uncertain: true });
  });
});
