import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Static checks on the migration's text; no database runs in CI.
const sql = readFileSync('supabase/migrations/20261203020000_class_notes_editing.sql', 'utf8').replace(/^\s*--.*$/gm, '');

function fn(name) {
  const start = sql.indexOf(`FUNCTION public.${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  const end = sql.indexOf('$$;', start);
  return sql.slice(start, end + 3);
}

const ADMIN_FUNCTIONS = [
  'admin_class_note_candidates',
  'admin_publish_class_note',
  'admin_reject_class_note_candidate',
  'admin_class_notes_overview',
  'admin_edit_class_note',
  'admin_set_class_note_status',
  'admin_reopen_class_note',
];

describe('20261203020000_class_notes_editing.sql', () => {
  it('keeps the sources table out of reach of students', () => {
    expect(sql).toMatch(/ALTER TABLE public\.class_note_sources ENABLE ROW LEVEL SECURITY;/);
    expect(sql).toMatch(/REVOKE ALL ON public\.class_note_sources FROM anon, authenticated, PUBLIC;/);
    expect(sql).not.toMatch(/GRANT[^;]*ON public\.class_note_sources\b/);
    expect(sql).not.toMatch(/GRANT[^;]*ON public\.class_notes\b(?!_)/);
  });

  it('lets an upload be the source of one note only, and cascades from the upload', () => {
    expect(sql).toMatch(/material_id UUID\s+PRIMARY KEY REFERENCES public\.course_materials\(id\) ON DELETE CASCADE/);
    expect(sql).toMatch(/note_id\s+UUID\s+NOT NULL REFERENCES public\.class_notes\(id\) ON DELETE CASCADE/);
  });

  it('backfills single-source notes published under the earlier migration', () => {
    expect(sql).toMatch(/INSERT INTO public\.class_note_sources[\s\S]*FROM public\.class_notes WHERE material_id IS NOT NULL[\s\S]*ON CONFLICT \(material_id\) DO NOTHING;/);
  });

  it('deletes the whole note when any one source upload is deleted', () => {
    const trigger = fn('delete_note_with_source');
    // SECURITY DEFINER: the delete is usually a student removing their own
    // upload, and students have no privilege on class_notes.
    expect(trigger).toMatch(/SECURITY DEFINER/);
    expect(trigger).toMatch(/SET search_path = public, pg_temp/);
    expect(trigger).toMatch(/DELETE FROM class_notes WHERE id = OLD\.note_id;/);
    expect(sql).toMatch(/CREATE TRIGGER delete_note_with_source AFTER DELETE ON public\.class_note_sources\s+FOR EACH ROW/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.delete_note_with_source\(\) FROM PUBLIC;/);
  });

  it('shows students a published note only while every source is visible', () => {
    const view = sql.slice(sql.indexOf('CREATE OR REPLACE VIEW public.class_notes_published'), sql.indexOf('REVOKE ALL ON public.class_notes_published'));
    expect(view).toMatch(/n\.status = 'published'/);
    expect(view).toMatch(/AND EXISTS \(SELECT 1 FROM public\.class_note_sources s WHERE s\.note_id = n\.id\)/);
    expect(view).toMatch(/AND NOT EXISTS \([\s\S]*m\.moderation_status <> 'visible'\)/);
    // Same columns as 20261203010000, so CREATE OR REPLACE VIEW accepts it.
    expect(view).toMatch(/SELECT n\.id, n\.course_code, n\.course_slug, n\.department, n\.title, n\.body, n\.published_at\s/);
    expect(sql).toMatch(/GRANT SELECT ON public\.class_notes_published TO authenticated;/);
    expect(sql).toMatch(/REVOKE ALL ON public\.class_notes_published FROM anon, PUBLIC;/);
  });

  it('gates every admin function on is_admin() with a pinned search_path', () => {
    for (const name of ADMIN_FUNCTIONS) {
      const body = fn(name);
      expect(body, name).toMatch(/public\.is_admin\(\)/);
      expect(body, name).toMatch(/SECURITY DEFINER/);
      expect(body, name).toMatch(/SET search_path = public, pg_temp/);
      expect(sql, name).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC;`));
      expect(sql, name).toMatch(new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${name}\\([^)]*\\) TO authenticated;`));
    }
  });

  it('drops the single-upload functions it replaces', () => {
    expect(sql).toMatch(/DROP FUNCTION IF EXISTS public\.admin_review_class_note\(UUID, TEXT, TEXT, BOOLEAN\);/);
    expect(sql).toMatch(/DROP FUNCTION IF EXISTS public\.admin_list_class_notes\(\);/);
    expect(sql).toMatch(/DROP FUNCTION IF EXISTS public\.admin_withdraw_class_note\(UUID\);/);
  });

  it('only offers uploads that are not already a source', () => {
    expect(fn('admin_class_note_candidates')).toMatch(/NOT EXISTS \(SELECT 1 FROM class_note_sources s WHERE s\.material_id = m\.id\)/);
  });

  it('publishes only visible rep uploads of one course, never trusting caller course fields', () => {
    const body = fn('admin_publish_class_note');
    expect(body).toMatch(/v_count = 0 OR v_count > 20/);
    expect(body).toMatch(/count\(DISTINCT x\) FROM unnest\(p_material_ids\) x\) <> v_count/);
    expect(body).toMatch(/ORDER BY id FOR UPDATE/);
    expect(body).toMatch(/AND NOT uploaded_as_rep/);
    expect(body).toMatch(/moderation_status <> 'visible'/);
    expect(body).toMatch(/count\(DISTINCT \(course_slug, department, course_code\)\)[\s\S]*<> 1/);
    expect(body).toMatch(/FROM class_note_sources WHERE material_id = ANY \(p_material_ids\)/);
    expect(body).toMatch(/VALUES \(v_first\.id, v_first\.course_code, v_first\.course_slug, v_first\.department,/);
    // Sources keep the order the admin ticked them in.
    expect(body).toMatch(/unnest\(p_material_ids\) WITH ORDINALITY AS x\(id, ord\)/);
    expect(body).not.toMatch(/p_course|p_department/);
  });

  it('records a rejection as a source so the upload leaves the queue', () => {
    const body = fn('admin_reject_class_note_candidate');
    expect(body).toMatch(/'rejected'/);
    expect(body).toMatch(/INSERT INTO class_note_sources \(material_id, note_id, position\) VALUES \(v_m\.id, v_note, 1\);/);
  });

  it('edits only published or withdrawn notes, within the same length limits', () => {
    const body = fn('admin_edit_class_note');
    expect(body).toMatch(/status IN \('published', 'withdrawn'\)/);
    expect(body).toMatch(/char_length\(v_title\) NOT BETWEEN 1 AND 200/);
    expect(body).toMatch(/char_length\(v_body\) NOT BETWEEN 1 AND 50000/);
  });

  it('republishes a withdrawn note only while every source is visible', () => {
    const body = fn('admin_set_class_note_status');
    expect(body).toMatch(/WHERE id = p_id AND status = 'published'/);
    expect(body).toMatch(/WHERE id = p_id AND status = 'withdrawn' FOR UPDATE/);
    expect(body).toMatch(/m\.moderation_status <> 'visible'/);
    expect(body).toMatch(/Unknown status/);
  });

  it('sends only rejected or withdrawn notes back to the queue, never a published one', () => {
    const body = fn('admin_reopen_class_note');
    expect(body).toMatch(/DELETE FROM class_notes WHERE id = p_id AND status IN \('rejected', 'withdrawn'\);/);
  });

  it('ends by reloading the PostgREST schema', () => {
    expect(sql.trimEnd()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});
