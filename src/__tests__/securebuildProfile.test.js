import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  PROFILE_QUESTIONS, validateProfile, validateProject, profileLabel, profileCsv,
} from '../data/securebuild/profileQuestions';
import { cleanProject } from '../components/securebuild/useSecureBuild';

const SQL = readFileSync('supabase/migrations/20261205000000_securebuild.sql', 'utf8');

const complete = {
  platform_found: 'nairaland', builder_type: 'student_developer', product_category: 'fintech',
  main_concern: 'ndpa_compliance', prior_audit: 'never',
};

describe('builder profile questions', () => {
  it('asks exactly the five questions', () => {
    expect(PROFILE_QUESTIONS.map((q) => q.key)).toEqual(
      ['platform_found', 'builder_type', 'product_category', 'main_concern', 'prior_audit'],
    );
  });

  it('only offers values the database CHECK constraints accept', () => {
    for (const q of PROFILE_QUESTIONS) {
      const check = SQL.match(new RegExp(`${q.key}\\s+TEXT\\s+NOT NULL CHECK \\(${q.key} IN([^)]*)\\)`));
      expect(check, q.key).not.toBeNull();
      const allowed = [...check[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
      expect(q.options.map((o) => o.value).sort(), q.key).toEqual(allowed.sort());
    }
  });

  it('validates complete answers and explains what is missing', () => {
    expect(validateProfile(complete)).toBe('');
    expect(validateProfile({ ...complete, prior_audit: undefined })).toMatch(/security audit/);
    expect(validateProfile({ ...complete, main_concern: 'other' })).toMatch(/concern/);
    expect(validateProfile({ ...complete, main_concern: 'other', concern_other: 'Ransomware' })).toBe('');
    expect(validateProfile({ ...complete, main_concern: 'other', concern_other: 'x'.repeat(201) })).toMatch(/200/);
    expect(validateProfile(null)).not.toBe('');
  });

  it('reads an unknown stored value as "Other" rather than undefined', () => {
    expect(profileLabel('main_concern', 'quantum_risk')).toBe('Other');
    expect(profileCsv('main_concern', 'quantum_risk')).toBe('Other');
    expect(profileCsv('builder_type', 'iot_maker')).toBe('IoT/Hardware Maker');
  });
});

describe('projects', () => {
  const ok = { name: 'PayLite', type: 'web_app', category: 'fintech' };

  it('accepts a minimal project and rejects bad input', () => {
    expect(validateProject(ok)).toBe('');
    expect(validateProject({ ...ok, name: '  ' })).toMatch(/name/);
    expect(validateProject({ ...ok, url: 'paylite.ng' })).toMatch(/full live address/);
    expect(validateProject({ ...ok, url: 'https://paylite.ng' })).toBe('');
    expect(validateProject({ ...ok, repo_url: 'https://gitlab.com/a/b' })).toMatch(/GitHub/);
    expect(validateProject({ ...ok, type: 'desktop' })).toMatch(/kind/);
  });

  it('sends only the columns a builder may write, with blanks as NULL', () => {
    const row = cleanProject({ ...ok, url: ' ', repo_url: 'https://github.com/a/b/', verified: true, owner_id: 'x' });
    expect(Object.keys(row).sort()).toEqual(['category', 'description', 'name', 'repo_url', 'type', 'url']);
    expect(row.url).toBeNull();
    expect(row.repo_url).toBe('https://github.com/a/b');
  });
});

describe('SecureBuild migration', () => {
  const tables = ['sb_profiles', 'sb_projects', 'sb_scans', 'sb_findings', 'sb_ndpa_responses', 'sb_reports', 'sb_badges', 'sb_audit_events'];

  it('enables row-level security on every table', () => {
    for (const t of tables) expect(SQL, t).toMatch(new RegExp(`ALTER TABLE ${t}\\s+ENABLE ROW LEVEL SECURITY`));
  });

  it('never lets a builder write a result', () => {
    // Verified, scores, findings, reports, badges and the audit log are server-written.
    expect(SQL).not.toMatch(/GRANT[^;]*\b(INSERT|UPDATE|ALL)\b[^;]*ON sb_scans TO authenticated/);
    expect(SQL).not.toMatch(/GRANT[^;]*\b(INSERT|ALL)\b[^;]*ON sb_(findings|reports|badges) TO authenticated/);
    expect(SQL).not.toMatch(/GRANT[^;]*ON sb_audit_events TO/);
    const projectWrites = SQL.match(/GRANT (?:INSERT|UPDATE) \(([^)]*)\) ON sb_projects TO authenticated/g);
    expect(projectWrites).toHaveLength(2);
    for (const g of projectWrites) expect(g).not.toMatch(/verified|verify_token|owner_id/);
    expect(SQL).toMatch(/GRANT UPDATE \(status\) ON sb_findings TO authenticated/);
    expect(SQL).toMatch(/GRANT UPDATE \(public\) ON sb_badges TO authenticated/);
  });

  it('resets verification whenever the URL changes', () => {
    expect(SQL).toMatch(/BEFORE UPDATE OF url ON sb_projects/);
    expect(SQL).toMatch(/NEW\.verified\s+:= FALSE/);
    expect(SQL).toMatch(/NEW\.verify_token\s+:= replace\(gen_random_uuid/);
  });

  it('keeps both buckets private and uploads in the uploader\'s own folder', () => {
    expect(SQL).toMatch(/UPDATE storage\.buckets SET public = false WHERE id = 'securebuild-uploads'/);
    expect(SQL).toMatch(/UPDATE storage\.buckets SET public = false WHERE id = 'securebuild-reports'/);
    expect(SQL).toMatch(/\(storage\.foldername\(name\)\)\[1\] = \(SELECT auth\.uid\(\)\)::TEXT/);
  });

  it('exports research data without user ids', () => {
    const fn = SQL.slice(SQL.indexOf('FUNCTION sb_admin_profile_export'), SQL.indexOf('FUNCTION sb_admin_scan_stats'));
    expect(fn).toMatch(/IF NOT is_admin\(\)/);
    expect(fn.slice(fn.indexOf('RETURNS TABLE'), fn.indexOf('LANGUAGE'))).not.toMatch(/user_id|email|name\b/);
  });
});
