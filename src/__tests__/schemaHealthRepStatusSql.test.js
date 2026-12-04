import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Static checks on the migrations' text; no database runs in CI.
const read = (f) => readFileSync(`supabase/migrations/${f}`, 'utf8').replace(/^\s*--.*$/gm, '');
const health = read('20261203030000_admin_schema_health.sql');
const repStatus = read('20261203040000_rep_upload_status.sql');

describe('20261203030000_admin_schema_health.sql', () => {
  it('answers admins only, with a pinned search_path', () => {
    expect(health).toMatch(/SECURITY DEFINER STABLE SET search_path = public, pg_temp/);
    expect(health).toMatch(/IF NOT public\.is_admin\(\) THEN RETURN; END IF;/);
    expect(health).toMatch(/REVOKE ALL ON FUNCTION public\.admin_schema_check\(JSONB\) FROM PUBLIC;/);
    expect(health).toMatch(/GRANT EXECUTE ON FUNCTION public\.admin_schema_check\(JSONB\) TO authenticated;/);
  });

  it('only reads the catalogue: no writes, no dynamic SQL built from the input', () => {
    expect(health).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP)\b/);
    // The one EXECUTE is a fixed string with the bucket id passed as a parameter.
    const executes = health.match(/EXECUTE\s+'[^']*'/g) ?? [];
    expect(executes).toHaveLength(1);
    expect(health).toMatch(/EXECUTE 'SELECT EXISTS \(SELECT 1 FROM storage\.buckets WHERE id = \$1 AND NOT public\)'\s+INTO v_ok USING v_item ->> 'bucket';/);
    // (GRANT/REVOKE EXECUTE ON FUNCTION is a privilege, not dynamic SQL.)
    expect(health).not.toMatch(/\bEXECUTE\s+(?!ON\b)[^']/);
  });

  it('bounds the list and survives a malformed item', () => {
    expect(health).toMatch(/jsonb_array_length\(p_checks\) > 500/);
    expect(health).toMatch(/EXCEPTION WHEN OTHERS THEN\s+v_ok := FALSE;/);
  });

  it('answers one row per item, in order', () => {
    expect(health).toMatch(/idx := v_i;\s+present := coalesce\(v_ok, FALSE\);\s+RETURN NEXT;\s+v_i := v_i \+ 1;/);
  });

  it('ends by reloading the PostgREST schema', () => {
    expect(health.trimEnd()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});

describe('20261203040000_rep_upload_status.sql', () => {
  it('returns only the caller’s own rep uploads', () => {
    expect(repStatus).toMatch(/WHERE auth\.uid\(\) IS NOT NULL\s+AND m\.uploaded_by = auth\.uid\(\)\s+AND m\.uploaded_as_rep/);
    expect(repStatus).toMatch(/SECURITY DEFINER STABLE SET search_path = public, pg_temp/);
    expect(repStatus).toMatch(/REVOKE ALL ON FUNCTION public\.my_rep_uploads\(\) FROM PUBLIC;/);
  });

  it('never says which admin reviewed it', () => {
    const returns = repStatus.slice(repStatus.indexOf('RETURNS TABLE'), repStatus.indexOf('LANGUAGE'));
    expect(returns).not.toMatch(/reviewed_by|admin|uploaded_by/);
    expect(repStatus).not.toMatch(/n\.reviewed_by/);
  });

  it('decides hidden first, and published only if students can really read it', () => {
    const order = ['hidden', 'no_text', 'waiting', 'published', 'paused', 'withdrawn', 'not_used']
      .map((s) => repStatus.indexOf(`'${s}'`));
    expect(order.every((at) => at > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(repStatus).toMatch(/SELECT 1 FROM class_notes_published p WHERE p\.id = n\.id\) THEN 'published'/);
  });

  it('shows a note title only for notes that were published', () => {
    expect(repStatus).toMatch(/CASE WHEN n\.status IN \('published', 'withdrawn'\) THEN n\.title END/);
  });

  it('ends by reloading the PostgREST schema', () => {
    expect(repStatus.trimEnd()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });
});
