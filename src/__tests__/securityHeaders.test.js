import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The Content-Security-Policy is set in one place only: vercel.json (no
// <meta http-equiv> in index.html, no other headers block). These tests pin
// the two loosenings the Linux Lab needs to exactly what v86 uses, so a later
// edit cannot widen them by accident.

const vercel = JSON.parse(readFileSync(resolve(__dirname, '../../vercel.json'), 'utf8'));
const indexHtml = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');

function cspHeaders() {
  return vercel.headers.flatMap((block) =>
    block.headers.filter((h) => h.key.toLowerCase() === 'content-security-policy'));
}

function directives() {
  const [header] = cspHeaders();
  return Object.fromEntries(
    header.value.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
      const [name, ...sources] = d.split(/\s+/);
      return [name, sources];
    }),
  );
}

describe('Content-Security-Policy', () => {
  it('is set once, for every path, and nowhere else', () => {
    expect(cspHeaders()).toHaveLength(1);
    const block = vercel.headers.find((b) => b.headers.some((h) => h.key === 'Content-Security-Policy'));
    expect(block.source).toBe('/(.*)');
    expect(indexHtml).not.toMatch(/http-equiv=["']?content-security-policy/i);
  });

  it("lets scripts come only from the site, plus WebAssembly compilation and nothing else", () => {
    // 'wasm-unsafe-eval' allows WebAssembly.compile/instantiate (v86's core and
    // its JIT). It does not allow eval() or new Function() for JavaScript;
    // 'unsafe-eval' would, and 'unsafe-inline' would allow injected <script>.
    expect(directives()['script-src']).toEqual(["'self'", "'wasm-unsafe-eval'"]);
  });

  it('lets workers start only from the site or from a blob the page itself made', () => {
    // 'self' covers the service worker (/sw.js). blob: is v86's timer worker,
    // built from a string inside the emulator. Never data: or another origin.
    expect(directives()['worker-src']).toEqual(["'self'", 'blob:']);
  });

  it('refuses plain strings as HTML or script addresses, outside two named policies', () => {
    // The policies are in src/lib/trustedTypes.js. Without 'allow-duplicates'
    // an injected script cannot make its own copy of either.
    const d = directives();
    expect(d['require-trusted-types-for']).toEqual(["'script'"]);
    expect(d['trusted-types']).toEqual(['default', 'arete-katex']);
  });

  it('talks to this project\'s database only, not to any Supabase project', () => {
    // A wildcard would let a page script send a stolen session to a project
    // the attacker made. Moving the database means changing this address too.
    const d = directives();
    const database = 'https://ggzucldiniltagxnktsv.supabase.co';
    for (const name of ['connect-src', 'img-src']) {
      expect(d[name].filter((s) => s.includes('supabase'))).toEqual([database]);
    }
  });

  it('keeps the rest of the policy strict', () => {
    const d = directives();
    expect(d['default-src']).toEqual(["'self'"]);
    expect(d['object-src']).toEqual(["'none'"]);
    expect(d['base-uri']).toEqual(["'self'"]);
    expect(d['frame-ancestors']).toEqual(["'none'"]);
    expect(d).not.toHaveProperty('child-src');
  });
});
