import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Static checks on the migration's text; no database runs in CI.
const sql = readFileSync('supabase/migrations/20261203050000_academic_aides.sql', 'utf8').replace(/--[^\n]*/g, '');

// The text of one CREATE FUNCTION, up to the next one.
function fn(name) {
  const at = sql.search(new RegExp(`CREATE OR REPLACE FUNCTION public\\.${name}\\(`));
  expect(at, `${name} is defined`).toBeGreaterThan(-1);
  const next = sql.slice(at + 1).search(/CREATE OR REPLACE (FUNCTION|VIEW)/);
  return next === -1 ? sql.slice(at) : sql.slice(at, at + 1 + next);
}

const REVIEW_FUNCTIONS = [
  'admin_class_note_candidates', 'admin_publish_class_note', 'admin_reject_class_note_candidate',
  'admin_class_notes_overview', 'admin_edit_class_note', 'admin_set_class_note_status', 'admin_reopen_class_note',
];
const DEFINERS = [
  'is_aide_for', 'can_curate_class_notes', 'admin_set_academic_aide', 'admin_list_academic_aides',
  'admin_renew_academic_aide', 'admin_class_note_reviewers', 'admin_set_role', ...REVIEW_FUNCTIONS,
];

describe('20261203050000_academic_aides.sql', () => {
  it('gives students no write path to the role: read own row or admin, SELECT only', () => {
    expect(sql).toMatch(/CREATE POLICY "read own aide row or admin" ON public\.academic_aides\s+FOR SELECT USING \(auth\.uid\(\) = user_id OR public\.is_admin\(\)\);/);
    expect(sql).toMatch(/REVOKE ALL ON public\.academic_aides FROM anon, authenticated, PUBLIC;/);
    expect(sql).not.toMatch(/GRANT (INSERT|UPDATE|DELETE|ALL)[^;]*ON public\.academic_aides/);
  });

  it('pins search_path on every definer function and revokes them from PUBLIC', () => {
    for (const name of DEFINERS) {
      expect(fn(name), name).toMatch(/SECURITY DEFINER (STABLE )?SET search_path = public, pg_temp/);
      expect(sql, name).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC;`));
    }
  });

  it('ends an aide’s powers with the academic session', () => {
    expect(fn('is_aide_for')).toMatch(/academic_session = current_academic_session\(\)/);
    expect(fn('can_curate_class_notes')).toMatch(/a\.academic_session = current_academic_session\(\)/);
  });

  it('scopes an aide to their own class’s catalogue courses, in their pool or the shared one', () => {
    const scope = fn('can_curate_class_notes');
    expect(scope).toMatch(/SELECT public\.is_admin\(\) OR EXISTS/);
    expect(scope).toMatch(/JOIN catalogue_courses c ON c\.department = a\.department AND c\.level = a\.level/);
    expect(scope).toMatch(/a\.user_id = auth\.uid\(\)/);
    expect(scope).toMatch(/c\.course_code = p_course_code/);
    expect(scope).toMatch(/p_department IN \(a\.department, 'general'\)/);
  });

  it('never treats staff as an aide, even with an aide row left over', () => {
    expect(fn('is_aide_for')).toMatch(/AND NOT EXISTS \(SELECT 1 FROM user_roles r WHERE r\.user_id = auth\.uid\(\)\)/);
    expect(fn('can_curate_class_notes')).toMatch(/AND NOT EXISTS \(SELECT 1 FROM user_roles r WHERE r\.user_id = a\.user_id\)\);/);
  });

  it('refuses to make a sitting aide staff, as it refuses a sitting rep', () => {
    const role = fn('admin_set_role');
    expect(role).toMatch(/IF NOT is_admin\(\) THEN/);
    expect(role).toMatch(/IF EXISTS \(SELECT 1 FROM course_reps WHERE user_id = p_user_id\) THEN/);
    const aide = role.indexOf('IF EXISTS (SELECT 1 FROM academic_aides WHERE user_id = p_user_id) THEN');
    expect(aide).toBeGreaterThan(-1);
    expect(aide).toBeLessThan(role.indexOf('INSERT INTO user_roles'));
    // Removing a role still works for anyone.
    expect(role.indexOf("'Role removed.'")).toBeLessThan(aide);
  });

  it('only lets an admin appoint, and never a lecturer, an admin or foundation mode', () => {
    const set = fn('admin_set_academic_aide');
    expect(set).toMatch(/IF NOT public\.is_admin\(\) THEN/);
    expect(set).toMatch(/IF EXISTS \(SELECT 1 FROM user_roles WHERE user_id = p_user_id\) THEN/);
    expect(set).toMatch(/p_department = 'general' OR p_department !~ '\^\[a-zA-Z\]\+\$'/);
    expect(set).toMatch(/NOT EXISTS \(SELECT 1 FROM catalogue_courses WHERE department = p_department AND level = p_level\)/);
    expect(fn('admin_list_academic_aides')).toMatch(/IF NOT public\.is_admin\(\) THEN RETURN; END IF;/);
    expect(fn('admin_renew_academic_aide')).toMatch(/IF NOT public\.is_admin\(\) THEN/);
    expect(fn('admin_renew_academic_aide')).toMatch(/SELECT \* FROM public\.admin_set_academic_aide\(/);
  });

  it('gates every class-note review function on the scope helper, not on admin alone', () => {
    for (const name of REVIEW_FUNCTIONS) {
      const body = fn(name);
      expect(body, name).toMatch(/can_curate_class_notes\(/);
      expect(body, name).not.toMatch(/IF NOT public\.is_admin\(\)/);
      expect(body, name).not.toMatch(/WHERE public\.is_admin\(\)/);
    }
  });

  it('checks the scope of every upload in a note before saying anything else about them', () => {
    const publish = fn('admin_publish_class_note');
    const scope = publish.indexOf('NOT public.can_curate_class_notes(department, course_code)');
    expect(scope).toBeGreaterThan(-1);
    for (const later of ['NOT (uploaded_as_aide OR uploaded_as_rep)', "moderation_status <> 'visible'", 'class_note_sources WHERE material_id']) {
      expect(publish.indexOf(later), later).toBeGreaterThan(scope);
    }
    // An out-of-scope upload reads exactly like a missing one.
    expect(fn('admin_reject_class_note_candidate')).toMatch(/IF NOT FOUND OR NOT public\.can_curate_class_notes\(v_m\.department, v_m\.course_code\) THEN/);
  });

  it('reviews aide uploads and the rep uploads already in the queue', () => {
    expect(fn('admin_class_note_candidates')).toMatch(/WHERE \(m\.uploaded_as_aide OR m\.uploaded_as_rep\)/);
  });

  it('shows who reviewed a note to admins only', () => {
    expect(fn('admin_class_note_reviewers')).toMatch(/WHERE public\.is_admin\(\) AND n\.reviewed_by IS NOT NULL/);
  });

  it('appends the badge as the view’s last column and keeps the moderation filter', () => {
    const view = sql.slice(sql.indexOf('CREATE OR REPLACE VIEW public.course_materials_visible'));
    expect(view).toMatch(/uploaded_as_rep,\s+uploaded_as_aide\s+FROM public\.course_materials\s+WHERE moderation_status = 'visible';/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS uploaded_as_aide BOOLEAN NOT NULL DEFAULT FALSE/);
    expect(sql).toMatch(/GRANT SELECT \(uploaded_as_aide\) ON public\.course_materials TO authenticated;/);
    expect(sql).not.toMatch(/GRANT (INSERT|UPDATE)[^;]*ON public\.course_materials/);
  });

  it('keeps the review functions’ signatures, so nothing has to be dropped', () => {
    expect(sql).not.toMatch(/DROP FUNCTION/);
  });

  it('ends by reloading the PostgREST schema', () => {
    expect(sql.trimEnd()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});

describe('20261203060000_aide_queue_and_reports.sql', () => {
  const q = readFileSync('supabase/migrations/20261203060000_aide_queue_and_reports.sql', 'utf8').replace(/--[^\n]*/g, '');
  const body = (name) => {
    const at = q.indexOf(`FUNCTION public.${name}(`);
    expect(at, name).toBeGreaterThan(-1);
    return q.slice(at, q.indexOf('$$;', at));
  };

  it('scopes both answers with the same helper as the review queue', () => {
    const summary = body('class_notes_queue_summary');
    expect(summary.match(/public\.can_curate_class_notes\(m\.department, m\.course_code\)/g)).toHaveLength(2);
    expect(body('class_material_reports')).toMatch(/WHERE public\.can_curate_class_notes\(m\.department, m\.course_code\)/);
  });

  it('counts waiting uploads exactly as admin_class_note_candidates lists them', () => {
    const summary = body('class_notes_queue_summary');
    for (const filter of ['(m.uploaded_as_aide OR m.uploaded_as_rep)', 'm.extracted_text IS NOT NULL',
      "m.moderation_status = 'visible'", 'NOT EXISTS (SELECT 1 FROM class_note_sources s WHERE s.material_id = m.id)']) {
      expect(summary, filter).toContain(filter);
    }
  });

  it('never returns who reported or what they wrote', () => {
    const reports = body('class_material_reports');
    const returns = reports.slice(reports.indexOf('RETURNS TABLE'), reports.indexOf('LANGUAGE'));
    expect(returns).not.toMatch(/reporter|details|resolved_by|uploaded_by/);
    expect(reports).not.toMatch(/r\.reporter|r\.details|uploaded_by/);
    expect(reports).toMatch(/r\.resolved_at IS NULL/);
  });

  it('only reads: no writes, and nothing an aide could use to hide or remove a file', () => {
    expect(q).not.toMatch(/\b(INSERT|UPDATE|DELETE|ALTER|DROP)\b/);
    expect(q).not.toMatch(/moderate_material/);
  });

  it('pins search_path, revokes from PUBLIC, and reloads the schema', () => {
    for (const name of ['class_notes_queue_summary', 'class_material_reports']) {
      expect(body(name)).toMatch(/SECURITY DEFINER STABLE SET search_path = public, pg_temp/);
      expect(q).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\(\\) FROM PUBLIC;`));
    }
    expect(q.trimEnd()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});
