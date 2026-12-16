import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SITE_URL } from '../data/siteMeta';

// RFC 9116: a security.txt past its Expires date must be treated as stale, so
// this fails a month before that date to give time to renew it.
const text = readFileSync('public/.well-known/security.txt', 'utf8');
const field = (name) => text.match(new RegExp(`^${name}: (.+)$`, 'm'))?.[1];

describe('security.txt', () => {
  it('names a contact and the policy', () => {
    expect(field('Contact')).toMatch(/^https:\/\//);
    expect(field('Policy')).toMatch(/SECURITY\.md$/);
  });

  it('is canonical on the live site', () => {
    expect(field('Canonical')).toBe(`${SITE_URL}/.well-known/security.txt`);
  });

  it('has not expired and is renewed at least a month ahead', () => {
    const expires = Date.parse(field('Expires'));
    expect(Number.isNaN(expires)).toBe(false);
    expect(
      expires - Date.now(),
      'public/.well-known/security.txt expires within a month: set Expires a year ahead and commit it',
    ).toBeGreaterThan(30 * 24 * 60 * 60 * 1000);
  });

  it('carries no email address for harvesters to collect', () => {
    expect(text).not.toMatch(/@[a-z0-9-]+\.[a-z]/i);
  });
});
