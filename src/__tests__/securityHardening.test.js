import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = 'supabase/migrations';
const FIX = '20261222000000_security_hardening.sql';
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
const read = (f) => readFileSync(`${DIR}/${f}`, 'utf8').replace(/--[^\n]*/g, '');

const createdViews = (sql) => [...sql.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+(?:public\.)?(\w+)/gi)].map((m) => m[1]);
const revokesStudents = (sql, view) =>
  new RegExp(`REVOKE\\s+ALL\\s+ON\\s+(?:public\\.)?${view}\\s+FROM\\s+[^;]*\\bauthenticated\\b`, 'i').test(sql);

describe('views students can reach', () => {
  it('are all made read-only by the hardening migration', () => {
    const before = new Set(FILES.filter((f) => f < FIX).flatMap((f) => createdViews(read(f))));
    expect(before.size).toBeGreaterThan(0);
    for (const view of before) expect(revokesStudents(read(FIX), view), view).toBe(true);
  });

  it('are made read-only by any later migration that creates one', () => {
    for (const f of FILES.filter((x) => x > FIX)) {
      for (const view of createdViews(read(f))) expect(revokesStudents(read(f), view), `${f}: ${view}`).toBe(true);
    }
  });
});
