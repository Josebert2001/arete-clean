import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, ShieldAlert, TriangleAlert } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SCHEMA_MANIFEST, flattenChecks, summarize } from '../data/schemaManifest';

const missingFn = (e) => e?.code === 'PGRST202' || e?.code === '42883';

/**
 * "Database setup" on /admin: which hand-applied migrations the database is
 * missing. The list of what to look for is src/data/schemaManifest.js; the
 * database only answers yes or no per item (admin_schema_check, migration
 * 20261203030000). A missing security migration is listed first, because
 * several protections fail open — nothing else on the site shows they are off.
 */
export default function SchemaHealth() {
  const checks = useMemo(() => flattenChecks().map((f) => f.check), []);
  const [state, setState] = useState({ status: 'loading', rows: [] });
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const { data, error } = await supabase.rpc('admin_schema_check', { p_checks: checks });
      if (missingFn(error)) { setState({ status: 'needs-setup', rows: [] }); return; }
      // An admin always gets one row per check. Anything else is not an
      // answer, and reading it as "everything is missing" would be worse.
      if (error || !Array.isArray(data) || data.length !== checks.length) {
        setState({ status: 'error', rows: [] });
        return;
      }
      const present = new Set(data.filter((r) => r.present).map((r) => r.idx));
      setState({ status: 'ready', rows: summarize(present) });
    } catch {
      setState({ status: 'error', rows: [] });
    }
  }, [checks]);

  useEffect(() => { (async () => { await load(); })(); }, [load]);

  const rows = state.rows;
  const gaps = rows.filter((r) => r.status === 'missing' || r.status === 'partial');
  const securityGaps = gaps.filter((r) => r.risk === 'security');
  const checked = rows.filter((r) => r.status !== 'unchecked');
  const ordered = [...securityGaps, ...gaps.filter((r) => r.risk !== 'security')];

  return (
    <section aria-labelledby="schema-health-heading" className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="schema-health-heading" className="font-display text-xl font-bold text-ink">Database setup</h2>
        <button type="button" onClick={load} disabled={state.status === 'loading'}
          className="text-xs font-medium text-coffee-700 underline hover:text-ink disabled:opacity-50">Check again</button>
      </div>

      {state.status === 'loading' && <Loader2 className="mt-3 h-5 w-5 animate-spin text-coffee-500" />}
      {state.status === 'error' && <p role="status" className="mt-2 text-sm text-rust">Could not check the database setup. Please reload.</p>}
      {state.status === 'needs-setup' && <p role="status" className="mt-2 text-sm text-coffee-700">
        Apply <code>20261203030000_admin_schema_health.sql</code> in the Supabase SQL editor to see which migrations
        this database has.
      </p>}

      {state.status === 'ready' && <>
        {gaps.length === 0
          ? <p role="status" className="mt-2 flex items-center gap-2 text-sm text-moss">
            <CheckCircle2 size={16} aria-hidden="true" />
            All {checked.length} checked migrations are applied.
          </p>
          : <div role="status" className="mt-2 text-sm">
            <p className={securityGaps.length ? 'font-medium text-rust' : 'text-ink'}>
              {gaps.length} of {checked.length} checked migrations {gaps.length === 1 ? 'is' : 'are'} not fully applied
              {securityGaps.length > 0 && <>, including {securityGaps.length} that {securityGaps.length === 1 ? 'turns' : 'turn'} a protection off</>}.
            </p>
            <p className="mt-1 text-xs text-coffee-600">
              Apply them in the Supabase SQL editor in file-name order (the oldest first). Each file lists what it needs.
            </p>
          </div>}

        {ordered.length > 0 && <ul className="mt-4 space-y-2">
          {ordered.map((r) => <GapRow key={r.file} row={r} />)}
        </ul>}

        <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}
          className="mt-4 text-xs font-medium text-coffee-700 underline hover:text-ink">
          {showAll ? 'Hide the full list' : `Show all ${SCHEMA_MANIFEST.length} migrations`}
        </button>
        {showAll && <ul className="mt-2 divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper text-xs">
          {rows.map((r) => <li key={r.file} className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2">
            <span>
              <code className="text-ink">{r.file}</code>
              <span className="block text-coffee-600">{r.what}{r.status === 'unchecked' ? ` — ${r.note}` : ''}</span>
            </span>
            <StatusChip status={r.status} />
          </li>)}
        </ul>}
      </>}
    </section>
  );
}

function GapRow({ row }) {
  const security = row.risk === 'security';
  const Icon = security ? ShieldAlert : TriangleAlert;
  return <li className={`rounded-xl border p-3 ${security ? 'border-rust/40 bg-rust/5' : 'border-coffee-200 bg-paper'}`}>
    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
      <Icon size={15} className={security ? 'text-rust' : 'text-ember'} aria-hidden="true" />
      <code>{row.file}</code>
      <StatusChip status={row.status} />
      {security && <span className="rounded-full bg-rust/15 px-2 py-0.5 text-[10px] font-medium uppercase text-rust">Security</span>}
    </p>
    <p className="mt-1 text-xs text-coffee-700">{row.what}. While missing: {row.missing}</p>
    {row.status === 'partial' && <p className="mt-1 text-xs text-coffee-600">
      Partly applied: {row.missingChecks.length} of {row.checks.length} items are missing. Read the file&apos;s header, then run it again.
    </p>}
  </li>;
}

const CHIP = {
  applied: ['Applied', 'bg-moss/15 text-moss'],
  missing: ['Missing', 'bg-rust/15 text-rust'],
  partial: ['Partly applied', 'bg-ember/15 text-ember'],
  unchecked: ['Not checkable', 'bg-coffee-100 text-coffee-600'],
};

function StatusChip({ status }) {
  const [label, cls] = CHIP[status] ?? [status, 'bg-coffee-100 text-coffee-600'];
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${cls}`}>{label}</span>;
}
