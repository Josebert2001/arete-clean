import { flattenChecks, summarize } from '../data/schemaManifest';

const CHECKS = flattenChecks().map((f) => f.check);

/**
 * Ask the database which migrations it is missing (admin_schema_check,
 * migration 20261203030000; admins only). Used by the Database setup panel on
 * /admin and by the count on the Admin link.
 *
 *   { status: 'ready', rows }        one row per migration, see summarize()
 *   { status: 'needs-setup', rows }  the check itself is not in the database
 *   { status: 'error', rows }        no usable answer
 */
export async function loadSchemaStatus(supabase) {
  try {
    const { data, error } = await supabase.rpc('admin_schema_check', { p_checks: CHECKS });
    if (error?.code === 'PGRST202' || error?.code === '42883') return { status: 'needs-setup', rows: [] };
    // An admin always gets one row per check. Anything else is not an
    // answer, and reading it as "everything is missing" would be worse.
    if (error || !Array.isArray(data) || data.length !== CHECKS.length) return { status: 'error', rows: [] };
    return { status: 'ready', rows: summarize(new Set(data.filter((r) => r.present).map((r) => r.idx))) };
  } catch {
    return { status: 'error', rows: [] };
  }
}

export const isGap = (row) => row.status === 'missing' || row.status === 'partial';
