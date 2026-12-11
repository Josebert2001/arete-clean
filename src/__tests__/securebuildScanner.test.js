import { afterEach, describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { analyzeHeaders, analyzeCookies } from '../../api/_lib/securebuild/checks/headers.js';
import { checkExposedFiles } from '../../api/_lib/securebuild/checks/exposedFiles.js';
import { analyzeHandshake, handshakeFromError, isCertificateError } from '../../api/_lib/securebuild/checks/tls.js';
import { runSiteChecks } from '../../api/_lib/securebuild/checks/site.js';
import { scanSecrets, maskSecret } from '../../api/_lib/securebuild/secrets.js';
import { readUpload, ArchiveError } from '../../api/_lib/securebuild/archive.js';
import { collectDependencies, parsePackageLock, parseRequirements } from '../../api/_lib/securebuild/lockfiles.js';
import { checkVulnerabilities, setOsvFetchForTests } from '../../api/_lib/securebuild/osv.js';
import { parseRepoUrl } from '../../api/_lib/securebuild/github.js';
import { FINDINGS } from '../data/securebuild/findings';
import { scoreFindings, gradeFor, severityCounts, badgeEligible } from '../data/securebuild/score';

// Fixtures are assembled at runtime so no key-shaped string is committed
// (GitHub push protection would rightly refuse it).
const FAKE = {
  paystackLive: `sk_${'live'}_${'A1b2C3d4'.repeat(4)}`,
  paystackTest: `sk_${'test'}_${'Z9y8X7w6'.repeat(4)}`,
  aws: `AK${'IA'}${'QWERTYUIOPASDFGH'}`,
  privateKey: `-----BEGIN RSA ${'PRIVATE'} KEY-----\nMIIBOgIBAAJBAKj34GkxFhD90vcNLYLInFEX6Ppy1tPf9Cnzj4p4WGeKLs1Pt8Qu\n-----END RSA ${'PRIVATE'} KEY-----`,
  mongo: `mongodb+srv://admin:${'S3cretPw9'}@cluster0.abcd.mongodb.net/shop`,
};
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (payload) => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}.${'s'.repeat(43)}`;

afterEach(() => setOsvFetchForTests(null));

describe('security headers', () => {
  it('reports every missing header on a bare response', () => {
    const keys = analyzeHeaders({}).map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining([
      'headers.csp_missing', 'headers.hsts_missing', 'headers.frame_missing',
      'headers.nosniff_missing', 'headers.referrer_missing', 'headers.permissions_missing',
    ]));
  });

  it('reports nothing for a well-configured response', () => {
    const headers = {
      'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
      'strict-transport-security': 'max-age=63072000; includeSubDomains',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=()',
      server: 'Vercel',
    };
    expect(analyzeHeaders(headers)).toEqual([]);
  });

  it('flags a short HSTS and version disclosure', () => {
    const keys = analyzeHeaders({ 'strict-transport-security': 'max-age=3600', server: 'nginx/1.18.0', 'x-powered-by': 'PHP/7.4.3' }).map((f) => f.key);
    expect(keys).toContain('headers.hsts_short');
    expect(keys).toContain('headers.version_disclosure');
  });
});

describe('cookie flags', () => {
  it('names the cookie and never its value', () => {
    const findings = analyzeCookies(['session=TOPSECRETVALUE123; Path=/', 'theme=dark; Secure; HttpOnly; SameSite=Lax']);
    expect(findings.map((f) => f.key).sort()).toEqual(['cookies.no_httponly', 'cookies.no_samesite', 'cookies.no_secure']);
    for (const f of findings) {
      expect(f.evidence).toContain('session');
      expect(JSON.stringify(f)).not.toContain('TOPSECRETVALUE123');
      expect(f.evidence).not.toContain('theme');
    }
  });

  it('handles no cookies at all', () => {
    expect(analyzeCookies(undefined)).toEqual([]);
  });
});

describe('exposed files', () => {
  const ok = (body, status = 200) => ({ status, headers: {}, body: Buffer.from(body) });

  it('does not mistake a catch-all home page for exposed files', async () => {
    const fetcher = async () => ok('<!doctype html><html><body>Welcome to PayLite</body></html>');
    const { findings, catchAll } = await checkExposedFiles('https://example.com', fetcher);
    expect(catchAll).toBe(true);
    expect(findings).toEqual([]);
  });

  it('detects an exposed .env and .git without storing contents', async () => {
    const fetcher = async (url) => {
      if (url.endsWith('/.env')) return ok('DB_PASSWORD=hunter2hunter2\nPAYSTACK_SECRET=abc123\n');
      if (url.endsWith('/.git/config')) return ok('[core]\n\trepositoryformatversion = 0\n');
      return ok('not found', 404);
    };
    const { findings } = await checkExposedFiles('https://example.com', fetcher);
    expect(findings.map((f) => f.key).sort()).toEqual(['exposed.env', 'exposed.git']);
    expect(JSON.stringify(findings)).not.toContain('hunter2');
    expect(findings.find((f) => f.key === 'exposed.env').evidence).toMatch(/not stored/);
  });

  it('detects a directory listing', async () => {
    const fetcher = async (url) => (url.endsWith('/uploads/') ? ok('<html><title>Index of /uploads</title></html>') : ok('', 404));
    const { findings } = await checkExposedFiles('https://example.com', fetcher);
    expect(findings.map((f) => f.key)).toEqual(['exposed.directory_listing']);
  });
});

describe('TLS', () => {
  const now = Date.parse('2026-12-05T00:00:00Z');
  it('accepts a valid certificate far from expiry', () => {
    expect(analyzeHandshake({ authorized: true, cert: { valid_to: 'Jun 1 00:00:00 2027 GMT' } }, now)).toEqual([]);
  });
  it('flags expired, untrusted and expiring certificates', () => {
    expect(analyzeHandshake({ authorized: false, cert: { valid_to: 'Nov 1 00:00:00 2026 GMT' } }, now).map((f) => f.key)).toEqual(['tls.cert_expired']);
    expect(analyzeHandshake({ authorized: false, authorizationError: 'SELF_SIGNED_CERT_IN_CHAIN', cert: { valid_to: 'Jun 1 00:00:00 2027 GMT' } }, now).map((f) => f.key)).toEqual(['tls.cert_invalid']);
    expect(analyzeHandshake({ authorized: true, cert: { valid_to: 'Dec 15 00:00:00 2026 GMT' } }, now).map((f) => f.key)).toEqual(['tls.cert_expiring']);
  });
  it('reports a certificate that strict validation rejected, without switching validation off', () => {
    expect(analyzeHandshake(handshakeFromError('CERT_HAS_EXPIRED'), now)).toEqual([{ key: 'tls.cert_expired', evidence: 'The certificate has expired.' }]);
    expect(analyzeHandshake(handshakeFromError('DEPTH_ZERO_SELF_SIGNED_CERT'), now)).toEqual([
      { key: 'tls.cert_invalid', evidence: 'Certificate problem: DEPTH_ZERO_SELF_SIGNED_CERT.' },
    ]);
    expect(handshakeFromError('ERR_TLS_CERT_ALTNAME_INVALID').ok).toBe(true);
    expect(handshakeFromError('ECONNREFUSED')).toEqual({ ok: false, error: 'ECONNREFUSED' });
    expect(isCertificateError('ETIMEDOUT')).toBe(false);
  });
  it('never turns certificate validation off anywhere in the scanner', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const { join } = await import('node:path');
    const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
    for (const file of walk('api').filter((f) => f.endsWith('.js'))) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED/);
    }
  });
});

describe('site checks together', () => {
  it('records a failed check as a note instead of failing the scan', async () => {
    const request = async () => { throw new Error('ECONNRESET'); };
    const tlsCheck = async () => { throw new Error('boom'); };
    const findings = await runSiteChecks('example.com', { request, tlsCheck });
    expect(findings.some((f) => f.key === 'scan.check_failed')).toBe(true);
    expect(scoreFindings(findings.map((f) => ({ severity: FINDINGS[f.key].severity })))).toBe(100);
  });

  it('flags a missing http→https redirect', async () => {
    const request = async (url) => ({ status: 200, headers: {}, body: Buffer.from('<html></html>'), offsiteRedirect: null, url });
    const findings = await runSiteChecks('example.com', { request, tlsCheck: async () => [] });
    expect(findings.map((f) => f.key)).toContain('tls.no_redirect');
  });
});

describe('secrets scanner', () => {
  const files = [
    { path: 'src/pay.js', text: `const key = "${FAKE.paystackLive}";\nconst test = "${FAKE.paystackTest}";` },
    { path: 'config/aws.js', text: `\n\nexport const id = '${FAKE.aws}';` },
    { path: 'deploy/key.pem', text: FAKE.privateKey },
    { path: 'server/db.js', text: `mongoose.connect("${FAKE.mongo}")` },
    { path: 'src/supabase.js', text: `const service = "${jwt({ role: 'service_role', iss: 'supabase' })}";\nconst anon = "${jwt({ role: 'anon', iss: 'supabase' })}";` },
    { path: 'firestore.rules', text: 'match /{document=**} {\n  allow read, write: if true;\n}' },
  ];
  const findings = scanSecrets(files);
  const keys = findings.map((f) => f.key);

  it('detects each fixture', () => {
    expect(keys).toEqual(expect.arrayContaining([
      'secrets.paystack_live', 'secrets.paystack_test', 'secrets.aws_key', 'secrets.private_key',
      'db.connection_string', 'secrets.supabase_service_role', 'db.firebase_open_rules',
    ]));
  });

  it('ignores the public Supabase anon key', () => {
    expect(keys.filter((k) => k === 'secrets.supabase_service_role')).toHaveLength(1);
  });

  it('stores only masked values, with file and line', () => {
    const serialized = JSON.stringify(findings);
    for (const secret of [FAKE.paystackLive, FAKE.paystackTest, FAKE.aws, 'S3cretPw9', 'MIIBOgIBAAJBAKj34']) {
      expect(serialized).not.toContain(secret);
    }
    expect(findings.find((f) => f.key === 'secrets.aws_key').location).toBe('config/aws.js:3');
    expect(findings.find((f) => f.key === 'db.connection_string').evidence).toContain('mongodb+srv://••••:••••@cluster0.abcd.mongodb.net');
  });

  it('skips placeholders and lockfiles', () => {
    const quiet = scanSecrets([
      { path: '.env.example', text: 'DATABASE_URL=postgres://user:password@localhost/app\nURL=mongodb://u:${DB_PASS}@db/x' },
      { path: 'package-lock.json', text: `"resolved": "${FAKE.paystackLive}"` },
    ]);
    expect(quiet).toEqual([]);
  });

  it('masks without revealing the middle', () => {
    expect(maskSecret(FAKE.paystackLive)).toBe(`sk_live_••••••${FAKE.paystackLive.slice(-2)}`);
    expect(maskSecret('short')).toBe('••••');
  });
});

describe('uploads', () => {
  it('reads code from a zip and skips node_modules and binaries', () => {
    const zip = Buffer.from(zipSync({
      'app/src/index.js': strToU8('console.log(1)'),
      'app/node_modules/x/index.js': strToU8('ignored'),
      'app/logo.png': new Uint8Array([137, 80, 78, 71]),
      'app/package-lock.json': strToU8('{}'),
    }));
    const { files, skipped } = readUpload(zip, 'app.zip');
    expect(files.map((f) => f.path).sort()).toEqual(['app/package-lock.json', 'app/src/index.js']);
    expect(skipped).toBe(2);
  });

  it('refuses empty, fake and bomb-like archives with a friendly message', () => {
    expect(() => readUpload(Buffer.alloc(0), 'x.zip')).toThrow(ArchiveError);
    expect(() => readUpload(Buffer.from('hello'), 'x.zip')).toThrow(/not a valid ZIP/);
    const bomb = Buffer.from(zipSync({ 'a.txt': new Uint8Array(900 * 1024) }, { level: 9 }));
    expect(() => readUpload(bomb, 'bomb.zip')).toThrow(/zip bomb/);
  });

  it('accepts a single lockfile', () => {
    expect(readUpload(Buffer.from('flask==2.0.0\n'), 'requirements.txt').files).toHaveLength(1);
  });
});

describe('dependency files', () => {
  it('reads package-lock v1 and v3', () => {
    const v1 = parsePackageLock(JSON.stringify({ lockfileVersion: 1, dependencies: { lodash: { version: '4.17.15' }, a: { version: '1.0.0', dependencies: { b: { version: '2.0.0' } } } } }));
    expect(v1.packages.map((p) => `${p.name}@${p.version}`).sort()).toEqual(['a@1.0.0', 'b@2.0.0', 'lodash@4.17.15']);
    const v3 = parsePackageLock(JSON.stringify({ lockfileVersion: 3, packages: { '': { name: 'app' }, 'node_modules/lodash': { version: '4.17.15' }, 'node_modules/@scope/x': { version: '1.2.3' } } }));
    expect(v3.packages.map((p) => p.name).sort()).toEqual(['@scope/x', 'lodash']);
  });

  it('reports a malformed lockfile instead of crashing', () => {
    const r = collectDependencies([{ path: 'package-lock.json', text: '{ not json' }]);
    expect(r.packages).toEqual([]);
    expect(r.notes[0].key).toBe('deps.unpinned');
  });

  it('pins requirements and counts the rest', () => {
    const r = parseRequirements('django==3.2.0\nrequests>=2\n# comment\nflask[async]==2.0.1 ; python_version>"3"\n');
    expect(r.packages.map((p) => p.name)).toEqual(['django', 'flask']);
    expect(r.unpinned).toBe(1);
  });

  it('asks for a lockfile when only package.json is present', () => {
    expect(collectDependencies([{ path: 'package.json', text: '{}' }]).notes[0].evidence).toMatch(/no lockfile/);
  });
});

describe('OSV dependency check', () => {
  it('returns the CVE and fixed version for a known-vulnerable package', async () => {
    setOsvFetchForTests(async (url) => {
      if (url.endsWith('/querybatch')) {
        return { ok: true, json: async () => ({ results: [{ vulns: [{ id: 'GHSA-p6mc-m468-83gw' }] }, {}] }) };
      }
      return {
        ok: true,
        json: async () => ({
          id: 'GHSA-p6mc-m468-83gw', aliases: ['CVE-2020-8203'], summary: 'Prototype Pollution in lodash',
          database_specific: { severity: 'HIGH' },
          affected: [{ package: { name: 'lodash', ecosystem: 'npm' }, ranges: [{ events: [{ introduced: '3.7.0' }, { fixed: '4.17.19' }] }] }],
        }),
      };
    });
    const out = await checkVulnerabilities([
      { ecosystem: 'npm', name: 'lodash', version: '4.17.15' },
      { ecosystem: 'npm', name: 'react', version: '19.0.0' },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ key: 'deps.vulnerable', severity: 'high' });
    expect(out[0].evidence).toContain('CVE-2020-8203');
    expect(out[0].detail.fixed).toBe('4.17.19');
  });

  it('returns nothing for no packages without calling OSV', async () => {
    setOsvFetchForTests(async () => { throw new Error('should not be called'); });
    expect(await checkVulnerabilities([])).toEqual([]);
  });
});

describe('scoring', () => {
  it('deducts by severity and never goes below zero', () => {
    expect(scoreFindings([])).toBe(100);
    expect(scoreFindings([{ severity: 'critical' }, { severity: 'high' }, { severity: 'medium' }, { severity: 'low' }, { severity: 'info' }])).toBe(60);
    expect(scoreFindings(Array.from({ length: 10 }, () => ({ severity: 'critical' })))).toBe(0);
    expect(scoreFindings(null)).toBe(100);
    expect(scoreFindings([{ severity: 'unknown' }])).toBe(100);
  });

  it('grades at the documented boundaries', () => {
    expect([100, 90, 89, 75, 74, 60, 59, 40, 39, 0].map(gradeFor)).toEqual(['A', 'A', 'B', 'B', 'C', 'C', 'D', 'D', 'F', 'F']);
    expect(gradeFor(Number.NaN)).toBe('F');
  });

  it('counts severities with every key present (no NaN in the UI)', () => {
    expect(severityCounts(undefined)).toEqual({ critical: 0, high: 0, medium: 0, low: 0, info: 0 });
  });

  it('only badges a recent A/B scan of the live site', () => {
    const now = Date.parse('2026-12-05T00:00:00Z');
    const base = { status: 'done', grade: 'B', sources: ['url'], finished_at: '2026-12-01T00:00:00Z' };
    expect(badgeEligible(base, now)).toBe(true);
    expect(badgeEligible({ ...base, grade: 'C' }, now)).toBe(false);
    expect(badgeEligible({ ...base, sources: ['upload'] }, now)).toBe(false);
    expect(badgeEligible({ ...base, finished_at: '2026-08-01T00:00:00Z' }, now)).toBe(false);
  });
});

describe('findings catalogue', () => {
  it('gives every entry a severity, explanation and valid lesson link', () => {
    for (const [key, f] of Object.entries(FINDINGS)) {
      expect(['critical', 'high', 'medium', 'low', 'info'], key).toContain(f.severity);
      expect(f.explain.length, key).toBeGreaterThan(40);
      if (f.learn) expect(f.learn.path, key).toMatch(/^\/tracks\/security\/sec-[a-z-]+$/);
      expect(key).toMatch(/^[a-z0-9_.-]{1,60}$/);
    }
  });
});

describe('GitHub repo URLs', () => {
  it('accepts only github.com/<owner>/<repo>', () => {
    expect(parseRepoUrl('https://github.com/acme/shop')).toEqual({ owner: 'acme', repo: 'shop' });
    expect(parseRepoUrl('https://github.com/acme/shop.git')).toEqual({ owner: 'acme', repo: 'shop' });
    expect(parseRepoUrl('https://evil.com/acme/shop')).toBeNull();
    expect(parseRepoUrl('https://github.com/../x')).toBeNull();
  });
});

describe('exposed-file probes that get no answer', () => {
  it('say the check did not finish instead of reading silence as "nothing exposed"', async () => {
    const { checkExposedFiles } = await import('../../api/_lib/securebuild/checks/exposedFiles.js');
    let n = 0;
    const fetcher = async () => {
      n += 1;
      if (n % 3 === 0) throw new Error('timed out');
      return { status: 404, body: Buffer.from('') };
    };
    const { findings } = await checkExposedFiles('https://example.com', fetcher);
    const note = findings.find((f) => f.key === 'scan.check_failed');
    expect(note).toBeDefined();
    expect(note.evidence).toMatch(/exposed-file requests got no answer/);
    expect(note.detail.unanswered).toBeGreaterThan(0);
  });

  it('adds no note when every probe answers', async () => {
    const { checkExposedFiles } = await import('../../api/_lib/securebuild/checks/exposedFiles.js');
    const { findings } = await checkExposedFiles('https://example.com', async () => ({ status: 404, body: Buffer.from('') }));
    expect(findings.find((f) => f.key === 'scan.check_failed')).toBeUndefined();
  });
});
