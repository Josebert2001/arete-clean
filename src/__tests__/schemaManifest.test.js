import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCHEMA_MANIFEST, flattenChecks, summarize } from '../data/schemaManifest';

const DIR = 'supabase/migrations';
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
const stripComments = (s) => s.replace(/--[^\n]*/g, '');
const SQL = Object.fromEntries(FILES.map((f) => [f, stripComments(readFileSync(`${DIR}/${f}`, 'utf8'))]));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bare = (name) => name.replace(/^(public|storage)\./, '');
// Optional schema prefix and optional quoting before a name.
const q = (name) => `(?:(?:public|storage)\\.)?"?${esc(bare(name))}"?`;

function createdIn(sql, check) {
  switch (check.kind) {
    case 'function':
      return new RegExp(`FUNCTION\\s+${q(check.name)}\\s*\\(`, 'i').test(sql);
    case 'relation':
      return new RegExp(`CREATE\\s+(?:OR\\s+REPLACE\\s+)?(?:UNIQUE\\s+)?(?:TABLE|VIEW|INDEX)\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${q(check.name)}\\b`, 'i').test(sql);
    case 'column':
      return new RegExp(`ALTER\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?${q(check.table)}[^;]*ADD\\s+COLUMN\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${esc(check.column)}\\b`, 'i').test(sql);
    case 'nullable':
      return new RegExp(`ALTER\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?${q(check.table)}[^;]*ALTER\\s+COLUMN\\s+${esc(check.column)}\\s+DROP\\s+NOT\\s+NULL`, 'i').test(sql);
    case 'policy':
      return new RegExp(`CREATE\\s+POLICY\\s+"${esc(check.name)}"\\s+ON\\s+${q(check.table)}\\b`, 'i').test(sql);
    case 'constraint':
      return new RegExp(`ALTER\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?${q(check.table)}[^;]*ADD\\s+CONSTRAINT\\s+${esc(check.name)}\\b`, 'i').test(sql);
    case 'no_privilege':
      return new RegExp(`REVOKE\\s+[^;]*\\b(?:${esc(check.privilege)}|ALL)\\b[^;]*\\bON\\s+(?:(?:TABLE\\s+)?${q(check.table)}|ALL\\s+TABLES\\s+IN\\s+SCHEMA\\s+public)\\s+FROM\\s+[^;]*\\b${esc(check.role)}\\b`, 'i').test(sql);
    case 'bucket_private':
      return new RegExp(`UPDATE\\s+storage\\.buckets\\s+SET\\s+public\\s*=\\s*false\\s+WHERE\\s+id\\s*=\\s*'${esc(check.bucket)}'`, 'i').test(sql);
    case 'source':
      return sql.includes(check.snippet);
    default:
      return false;
  }
}

describe('schemaManifest', () => {
  it('has exactly one entry per migration file, in file order', () => {
    expect(SCHEMA_MANIFEST.map((e) => e.file)).toEqual(FILES);
  });

  it('describes every entry, and explains any that cannot be checked', () => {
    for (const e of SCHEMA_MANIFEST) {
      expect(['security', 'feature'], e.file).toContain(e.risk);
      expect(e.what, e.file).toBeTruthy();
      if (e.checks.length === 0) expect(e.note, `${e.file} needs checks or a note`).toBeTruthy();
      else expect(e.missing, `${e.file} must say what breaks while it is missing`).toBeTruthy();
    }
  });

  it('only checks for things the migration itself creates', () => {
    for (const e of SCHEMA_MANIFEST) {
      for (const check of e.checks) {
        expect(createdIn(SQL[e.file], check), `${e.file}: ${JSON.stringify(check)}`).toBe(true);
      }
    }
  });

  it('never checks for something a later migration drops', () => {
    for (const e of SCHEMA_MANIFEST) {
      const later = FILES.filter((f) => f > e.file);
      for (const check of e.checks.filter((c) => c.kind === 'function' || c.kind === 'relation')) {
        const drop = new RegExp(`DROP\\s+(?:FUNCTION|TABLE|VIEW|INDEX)\\s+(?:IF\\s+EXISTS\\s+)?${q(check.name)}\\b`, 'i');
        for (const f of later) expect(drop.test(SQL[f]), `${f} drops ${check.name}, checked for ${e.file}`).toBe(false);
      }
    }
  });

  it('only checks a policy that still exists once every later migration has run', () => {
    for (const e of SCHEMA_MANIFEST) {
      for (const check of e.checks.filter((c) => c.kind === 'policy')) {
        const touch = new RegExp(`(DROP|CREATE)\\s+POLICY\\s+(?:IF\\s+EXISTS\\s+)?"${esc(check.name)}"\\s+ON\\s+${q(check.table)}\\b`, 'gi');
        const last = FILES.filter((f) => f >= e.file)
          .flatMap((f) => [...SQL[f].matchAll(touch)].map((m) => `${f}: ${m[1].toUpperCase()}`))
          .at(-1);
        expect(last, `"${check.name}" ends dropped`).toMatch(/: CREATE$/);
      }
    }
  });

  it('only checks a removed privilege that nothing grants back afterwards', () => {
    for (const e of SCHEMA_MANIFEST) {
      for (const check of e.checks.filter((c) => c.kind === 'no_privilege')) {
        const regrant = new RegExp(`GRANT\\s+[^;]*\\b(?:${esc(check.privilege)}|ALL)\\b[^;]*\\bON\\s+(?:(?:TABLE\\s+)?${q(check.table)}|ALL\\s+TABLES\\s+IN\\s+SCHEMA\\s+public)\\s+TO\\s+[^;]*\\b${esc(check.role)}\\b`, 'i');
        const revoke = new RegExp(`REVOKE\\s+[^;]*\\b(?:${esc(check.privilege)}|ALL)\\b[^;]*\\bON\\s+(?:(?:TABLE\\s+)?${q(check.table)}|ALL\\s+TABLES\\s+IN\\s+SCHEMA\\s+public)\\s+FROM`, 'gi');
        // In its own file, after the last revoke; and in every later file.
        const own = SQL[e.file];
        const lastRevoke = [...own.matchAll(revoke)].at(-1).index;
        expect(regrant.test(own.slice(lastRevoke)), `${e.file} grants ${check.privilege} back`).toBe(false);
        for (const f of FILES.filter((x) => x > e.file)) {
          expect(regrant.test(SQL[f]), `${f} grants ${check.privilege} on ${check.table} back`).toBe(false);
        }
      }
    }
  });

  it('looks for a function body phrase in the latest definition of that function', () => {
    for (const e of SCHEMA_MANIFEST) {
      for (const check of e.checks.filter((c) => c.kind === 'source')) {
        const defines = new RegExp(`FUNCTION\\s+${q(check.name)}\\s*\\(`, 'i');
        const lastDefiner = FILES.filter((f) => defines.test(SQL[f])).at(-1);
        expect(lastDefiner, `${check.name} is last defined in ${lastDefiner}`).toBe(e.file);
      }
    }
  });

  it('uses only kinds that admin_schema_check() understands', () => {
    const fn = SQL['20261203030000_admin_schema_health.sql'];
    for (const { check } of flattenChecks()) {
      expect(fn, check.kind).toMatch(new RegExp(`v_kind = '${check.kind}'`));
    }
  });

  it('keeps under the function’s 500-item limit', () => {
    expect(flattenChecks().length).toBeLessThanOrEqual(500);
  });

  it('marks the protections that fail open as security risks', () => {
    const risk = (f) => SCHEMA_MANIFEST.find((e) => e.file === f).risk;
    expect(risk('20260827000000_rate_limits.sql')).toBe('security');
    expect(risk('20260827030000_materials_lock_writes.sql')).toBe('security');
    expect(risk('20261110000000_materials_private_bucket.sql')).toBe('security');
    expect(risk('20261102050000_attendance_privacy.sql')).toBe('security');
  });
});

describe('summarize', () => {
  const manifest = [
    { file: 'a.sql', checks: [{ kind: 'function', name: 'f1' }, { kind: 'function', name: 'f2' }] },
    { file: 'b.sql', checks: [{ kind: 'function', name: 'f3' }] },
    { file: 'c.sql', checks: [], note: 'nothing to check' },
    { file: 'd.sql', checks: [{ kind: 'function', name: 'f4' }] },
  ];

  it('reads applied, partial, missing and unchecked from the present indexes', () => {
    const out = summarize(new Set([0, 3]), manifest);
    expect(out.map((e) => e.status)).toEqual(['partial', 'missing', 'unchecked', 'applied']);
    expect(out[0].missingChecks).toEqual([{ kind: 'function', name: 'f2' }]);
  });

  it('numbers checks across entries in manifest order', () => {
    expect(flattenChecks(manifest).map((f) => f.entry)).toEqual([0, 0, 1, 3]);
  });
});
