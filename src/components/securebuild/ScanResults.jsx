import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { SEVERITY_ORDER } from '../../data/securebuild/findings';
import { severityCounts, GRADE_MEANING } from '../../data/securebuild/score';
import FindingCard from './FindingCard';
import { GradePill, SbLoading } from './SbUi';

const formatDate = (iso) => {
  const t = Date.parse(iso ?? '');
  return Number.isFinite(t) ? new Date(t).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
};

const SOURCE_LABEL = { url: 'live site', upload: 'uploaded file', repo: 'GitHub repo' };

/** Score trend across finished scans, oldest → newest, as a small bar chart. */
export function ScoreTrend({ scans }) {
  const done = scans.filter((s) => s.status === 'done' && Number.isFinite(s.score)).slice(0, 10).reverse();
  if (done.length < 2) return null;
  const first = done[0].score;
  const last = done[done.length - 1].score;
  const change = last - first;
  return (
    <figure className="mt-4">
      <div className="flex items-end gap-1.5 h-16" aria-hidden="true">
        {done.map((s) => (
          <div key={s.id} className="flex-1 bg-moss/70 rounded-t" style={{ height: `${Math.max(4, s.score)}%` }} title={`${s.score}/100`} />
        ))}
      </div>
      <figcaption className="text-xs text-coffee-700 mt-2">
        Score over your last {done.length} scans: {first} → {last} ({change >= 0 ? `+${change}` : change})
      </figcaption>
    </figure>
  );
}

export default function ScanResults({ scans, selectedId, onSelect }) {
  const scan = scans.find((s) => s.id === selectedId) ?? scans.find((s) => s.status === 'done') ?? scans[0];
  const [findings, setFindings] = useState({ status: 'loading', rows: [] });

  const load = useCallback(async () => {
    if (!scan || scan.status !== 'done') { setFindings({ status: 'ready', rows: [] }); return; }
    const { data, error } = await supabase
      .from('sb_findings')
      .select('id, check_type, finding_key, severity, title, evidence_masked, location, detail, status')
      .eq('scan_id', scan.id);
    if (error) {
      console.error('SecureBuild findings load failed:', error.message);
      setFindings({ status: 'error', rows: [] });
      return;
    }
    const rank = (s) => SEVERITY_ORDER.indexOf(s);
    setFindings({ status: 'ready', rows: (data ?? []).sort((a, b) => rank(a.severity) - rank(b.severity)) });
  }, [scan]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const setStatus = async (id, status) => {
    const { error } = await supabase.from('sb_findings').update({ status }).eq('id', id);
    if (error) { console.error('SecureBuild status update failed:', error.message); return; }
    setFindings((f) => ({ ...f, rows: f.rows.map((r) => (r.id === id ? { ...r, status } : r)) }));
  };

  if (!scan) return <p className="text-sm text-coffee-700">No scans yet. Run your first check above.</p>;

  const counts = severityCounts(findings.rows);

  return (
    <div>
      {scans.length > 1 && (
        <div className="mb-4">
          <label htmlFor="sb-scan-pick" className="text-xs text-coffee-700 mr-2">Scan</label>
          <select id="sb-scan-pick" value={scan.id} onChange={(e) => onSelect(e.target.value)} className="text-sm bg-cream border border-coffee-200 rounded-lg px-2 py-1.5 max-w-full">
            {scans.map((s) => (
              <option key={s.id} value={s.id}>{formatDate(s.created_at)} · {s.status === 'done' ? `Grade ${s.grade}` : s.status}</option>
            ))}
          </select>
        </div>
      )}

      {scan.status === 'failed' && (
        <p className="text-sm text-rust" role="status">This scan could not run: {scan.error || 'unknown error'}</p>
      )}
      {(scan.status === 'queued' || scan.status === 'running') && (
        <p className="text-sm text-coffee-700" role="status">This scan has not finished. If it stays like this, run a new one.</p>
      )}

      {scan.status === 'done' && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <p className="font-display text-5xl font-bold text-ink">{scan.score}<span className="text-xl text-coffee-500">/100</span></p>
            <GradePill grade={scan.grade} />
          </div>
          <p className="text-sm text-coffee-700 mb-1">{GRADE_MEANING[scan.grade]}</p>
          <p className="text-xs text-coffee-600 mb-4">
            {formatDate(scan.finished_at)} · checked {(scan.sources ?? []).map((s) => SOURCE_LABEL[s] ?? s).join(', ')}
            {scan.target_host ? ` (${scan.target_host})` : ''}
          </p>
          <p className="text-xs text-coffee-700 mb-4">
            {SEVERITY_ORDER.filter((s) => counts[s] > 0).map((s) => `${counts[s]} ${s}`).join(' · ') || 'No findings'}
          </p>
          <ScoreTrend scans={scans} />

          {findings.status === 'loading' && <SbLoading label="Loading findings…" />}
          {findings.status === 'error' && <p className="text-sm text-rust" role="alert">Could not load the findings.</p>}
          {findings.status === 'ready' && findings.rows.length === 0 && (
            <p className="text-sm text-moss mt-4">Nothing found by these checks. That is good news — remember they are the basics, not a full test.</p>
          )}
          {findings.rows.length > 0 && (
            <ul className="space-y-3 mt-5">
              {findings.rows.map((f) => <FindingCard key={f.id} finding={f} onStatus={setStatus} />)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
