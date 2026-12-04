import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync('supabase/migrations/20261203000000_material_rep_badge.sql', 'utf8');
const reports = readFileSync('supabase/migrations/20261103010000_material_reports.sql', 'utf8');
const code = sql.replace(/^--.*$/gm, '');

function viewColumns(text) {
  const match = text.match(/CREATE OR REPLACE VIEW public\.course_materials_visible AS\s+SELECT([\s\S]*?)FROM/);
  expect(match).not.toBeNull();
  return match[1].split(',').map((c) => c.trim().replace(/\s+/g, ' '));
}

describe('20261203000000_material_rep_badge.sql', () => {
  it('adds the badge as a non-null flag that defaults to false', () => {
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS uploaded_as_rep BOOLEAN NOT NULL DEFAULT FALSE/);
  });

  it('grants students read access only — the server alone may set the badge', () => {
    expect(code).toMatch(/GRANT SELECT \(uploaded_as_rep\) ON public\.course_materials TO authenticated/);
    expect(code).not.toMatch(/GRANT[^;]*\b(INSERT|UPDATE|ALL)\b[^;]*course_materials\b/i);
  });

  it('appends the column to the view without changing the existing ones or the hidden-file filter', () => {
    const before = viewColumns(reports);
    const after = viewColumns(code);
    // CREATE OR REPLACE VIEW only allows new columns at the end.
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.at(-1)).toBe('uploaded_as_rep');
    expect(code).toMatch(/FROM public\.course_materials\s+WHERE moderation_status = 'visible';/);
    expect(code).toMatch(/REVOKE ALL ON public\.course_materials_visible FROM anon, PUBLIC;/);
  });

  it('ends by reloading the PostgREST schema cache', () => {
    expect(code.trim()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});
