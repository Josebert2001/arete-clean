import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync('supabase/migrations/20261203010000_class_notes.sql', 'utf8').replace(/^\s*--.*$/gm, '');

function fn(name) {
  const start = sql.indexOf(`FUNCTION public.${name}(`);
  expect(start).toBeGreaterThan(-1);
  const end = sql.indexOf('$$;', start);
  return sql.slice(start, end + 3);
}

describe('20261203010000_class_notes.sql', () => {
  it('gives students no direct access to the table — they read the view', () => {
    expect(sql).toMatch(/ALTER TABLE public\.class_notes ENABLE ROW LEVEL SECURITY;/);
    expect(sql).toMatch(/REVOKE ALL ON public\.class_notes FROM anon, authenticated, PUBLIC;/);
    expect(sql).not.toMatch(/GRANT[^;]*ON public\.class_notes\b(?!_)/);
    expect(sql).toMatch(/GRANT SELECT ON public\.class_notes_published TO authenticated;/);
    expect(sql).toMatch(/REVOKE ALL ON public\.class_notes_published FROM anon, PUBLIC;/);
  });

  it('shows only published notes whose source upload is still visible', () => {
    const view = sql.slice(sql.indexOf('CREATE OR REPLACE VIEW public.class_notes_published'), sql.indexOf('REVOKE ALL ON public.class_notes_published'));
    expect(view).toMatch(/JOIN public\.course_materials m ON m\.id = n\.material_id/);
    expect(view).toMatch(/n\.status = 'published' AND m\.moderation_status = 'visible'/);
  });

  it('never puts the one-source view back over the later every-source one on a re-run', () => {
    const guard = sql.indexOf("IF to_regclass('public.class_note_sources') IS NULL THEN");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(sql.indexOf('CREATE OR REPLACE VIEW public.class_notes_published'));
    expect(sql.indexOf('END IF;', guard)).toBeGreaterThan(sql.indexOf('CREATE OR REPLACE VIEW public.class_notes_published'));
  });

  it('deletes a note with its source upload, so account deletion removes it', () => {
    expect(sql).toMatch(/material_id\s+UUID\s+NOT NULL UNIQUE REFERENCES public\.course_materials\(id\) ON DELETE CASCADE/);
  });

  it('gates every admin function on is_admin() and pins search_path', () => {
    for (const name of ['admin_class_note_candidates', 'admin_review_class_note', 'admin_list_class_notes', 'admin_withdraw_class_note']) {
      const body = fn(name);
      expect(body, name).toMatch(/public\.is_admin\(\)/);
      expect(body, name).toMatch(/SECURITY DEFINER/);
      expect(body, name).toMatch(/SET search_path = public, pg_temp/);
      expect(sql, name).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC;`));
    }
  });

  it('only turns a course rep upload into notes, copying its course fields rather than trusting the caller', () => {
    const review = fn('admin_review_class_note');
    expect(review).toMatch(/IF NOT v_m\.uploaded_as_rep THEN/);
    expect(review).toMatch(/FOR UPDATE/);
    expect(review).toMatch(/VALUES \(v_m\.id, v_m\.course_code, v_m\.course_slug, v_m\.department,/);
    expect(review).toMatch(/IF p_publish AND v_m\.moderation_status <> 'visible' THEN/);
    expect(fn('admin_class_note_candidates')).toMatch(/AND m\.uploaded_as_rep\s+AND m\.extracted_text IS NOT NULL\s+AND m\.moderation_status = 'visible'/);
  });

  it('ends by reloading the PostgREST schema cache', () => {
    expect(sql.trim()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});
