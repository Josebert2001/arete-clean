import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { usePageTitle } from '../../utils/usePageTitle';
import { useLecturer } from '../../components/useLecturer';
import { PROFILE_QUESTIONS } from '../../data/securebuild/profileQuestions';
import { findingInfo } from '../../data/securebuild/findings';
import { answerCounts, profileExportCsv } from '../../data/securebuild/csvExport';
import { SbLoading, SbPage } from '../../components/securebuild/SbUi';
import AuditorAdminPanel from '../../components/securebuild/AuditorAdminPanel';

const missingFn = (e) => ['PGRST202', '42883', 'PGRST205', '42P01'].includes(e?.code);
const num = (v, digits = 0) => (Number.isFinite(Number(v)) && v !== null ? Number(v).toFixed(digits) : '—');

function Stat({ label, value }) {
  return (
    <div className="bg-paper border border-coffee-200 rounded-xl p-4">
      <p className="text-xs text-coffee-600 mb-1">{label}</p>
      <p className="font-display text-2xl font-bold text-ink">{value}</p>
    </div>
  );
}

// One series of counts: horizontal bars in one hue, every value printed, so
// nothing depends on colour or on hovering. The list is its own table view.
function Bars({ title, id, items, total }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section aria-labelledby={id} className="bg-paper border border-coffee-200 rounded-2xl p-5">
      <h2 id={id} className="font-display text-lg font-bold text-ink mb-3">{title}</h2>
      {items.length === 0 ? <p className="text-sm text-coffee-600">No data yet.</p> : (
        <ul className="space-y-2">
          {items.map((i) => {
            const pct = total > 0 ? Math.round((100 * i.count) / total) : 0;
            return (
              <li key={i.value} className="grid grid-cols-[minmax(0,10rem)_1fr_4.5rem] items-center gap-3 text-sm" title={`${i.label}: ${i.count}${total ? ` (${pct}%)` : ''}`}>
                <span className="text-coffee-700 truncate">{i.label}</span>
                <span className="h-3 bg-coffee-100 rounded" aria-hidden="true">
                  <span className="block h-full bg-moss rounded" style={{ width: `${(100 * i.count) / max}%` }} />
                </span>
                <span className="text-ink font-mono text-xs text-right">{i.count}{total ? ` · ${pct}%` : ''}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// /securebuild/admin — research dashboard and CSV export. Admins only; the
// database functions refuse anyone else, so this check is for the UI alone.
export default function SecureBuildAdmin() {
  const { status: roleStatus, role } = useLecturer();
  const [state, setState] = useState({ status: 'loading', rows: [], stats: null });
  usePageTitle('SecureBuild admin');

  useEffect(() => {
    if (roleStatus !== 'ready' || role !== 'admin' || !supabase) return undefined;
    let cancelled = false;
    (async () => {
      const [rowsRes, statsRes] = await Promise.all([
        supabase.rpc('sb_admin_profile_export'),
        supabase.rpc('sb_admin_scan_stats'),
      ]);
      if (cancelled) return;
      const err = rowsRes.error || statsRes.error;
      if (err) {
        console.error('SecureBuild admin load failed:', err.message);
        setState({ status: missingFn(err) ? 'not_set_up' : 'error', rows: [], stats: null });
        return;
      }
      setState({ status: 'ready', rows: rowsRes.data ?? [], stats: statsRes.data ?? {} });
    })();
    return () => { cancelled = true; };
  }, [roleStatus, role]);

  if (roleStatus !== 'ready') return <SbLoading />;
  if (role !== 'admin') return <SbPage><p className="text-coffee-700" role="status">This page is for Areté admins.</p></SbPage>;
  if (state.status === 'loading') return <SbLoading />;
  if (state.status === 'not_set_up') return <SbPage><p className="text-coffee-700" role="status">The SecureBuild migration has not been applied yet. See Database setup on /admin.</p></SbPage>;
  if (state.status === 'error') return <SbPage><p className="text-rust" role="alert">Could not load the SecureBuild figures. Please reload.</p></SbPage>;

  const { rows, stats } = state;
  const total = rows.length;
  const topFindings = (Array.isArray(stats.top_findings) ? stats.top_findings : [])
    .map((f) => ({ value: f.finding_key, label: findingInfo(f.finding_key).title, count: Number(f.count) || 0 }));

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([profileExportCsv(rows)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `securebuild-profiles-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">SecureBuild</p>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="display-heading text-3xl text-ink">Research dashboard</h1>
        <button type="button" className="btn-primary text-sm disabled:opacity-50" onClick={exportCsv} disabled={total === 0}>
          <Download size={16} /> Export CSV ({total} rows)
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        <Stat label="Builders" value={total} />
        <Stat label="Projects" value={num(stats.projects)} />
        <Stat label="Verified projects" value={num(stats.verified_projects)} />
        <Stat label="Finished scans" value={num(stats.scans)} />
        <Stat label="Average score" value={num(stats.average_score, 1)} />
        <Stat label="Avg. improvement" value={stats.average_improvement == null ? '—' : `${Number(stats.average_improvement) > 0 ? '+' : ''}${num(stats.average_improvement, 1)}`} />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {PROFILE_QUESTIONS.map((q) => (
          <Bars key={q.key} id={`sb-admin-${q.key}`} title={q.question} items={answerCounts(rows, q.key)} total={total} />
        ))}
        <Bars id="sb-admin-findings" title="Most common findings" items={topFindings} total={0} />
      </div>
      <p className="text-xs text-coffee-600 mt-6">The export is pseudonymous: a record number and the five answers, never a name, email or user id. Average improvement compares each project’s first and latest finished scan, for projects with two or more.</p>
      <AuditorAdminPanel />
    </div>
  );
}
