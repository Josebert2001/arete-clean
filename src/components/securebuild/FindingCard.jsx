import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, GraduationCap } from 'lucide-react';
import { findingInfo, SEVERITY_LABEL } from '../../data/securebuild/findings';

const TONE = {
  critical: 'bg-rust text-cream',
  high: 'bg-rust/15 text-rust',
  medium: 'bg-ember/15 text-ember',
  low: 'bg-coffee-100 text-coffee-700',
  info: 'bg-coffee-100 text-coffee-600',
};

export function SeverityPill({ severity }) {
  return (
    <span className={`inline-block text-[11px] font-mono uppercase tracking-wide px-2 py-0.5 rounded ${TONE[severity] ?? TONE.info}`}>
      {SEVERITY_LABEL[severity] ?? 'Info'}
    </span>
  );
}

const STATUS_LABEL = { open: 'Open', fixed: 'Fixed', accepted: 'Accepted risk' };

// Plain English first; evidence, steps, code and references behind "Show the fix".
export default function FindingCard({ finding, onStatus }) {
  const info = findingInfo(finding.finding_key);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const fixes = info.fixes ?? [];
  const vulns = Array.isArray(finding.detail?.vulns) ? finding.detail.vulns : [];
  const bodyId = `sb-finding-${finding.id}`;

  return (
    <li className="bg-paper border border-coffee-200 rounded-xl">
      <button
        type="button"
        className="w-full text-left p-4 flex items-start gap-3 min-h-[56px]"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((o) => !o)}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <SeverityPill severity={finding.severity} />
            {finding.status !== 'open' && <span className="text-[11px] font-mono text-moss">{STATUS_LABEL[finding.status]}</span>}
          </div>
          <p className={`font-semibold text-ink ${finding.status === 'open' ? '' : 'line-through decoration-coffee-400'}`}>{finding.title}</p>
          <p className="text-sm text-coffee-700 mt-1 line-clamp-2">{info.explain}</p>
        </div>
        <ChevronDown size={18} className={`text-coffee-500 shrink-0 mt-1 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div id={bodyId} className="px-4 pb-4 space-y-4 text-sm">
          <p className="text-coffee-700 leading-relaxed">{info.explain}</p>

          {finding.evidence_masked && (
            <div>
              <p className="text-xs font-mono uppercase tracking-wide text-coffee-600 mb-1">What we saw</p>
              <p className="font-mono text-xs bg-cream border border-coffee-200 rounded-lg p-3 break-words">{finding.evidence_masked}</p>
            </div>
          )}

          {vulns.length > 0 && (
            <ul className="space-y-1 text-xs">
              {vulns.map((v) => (
                <li key={v.id} className="flex flex-wrap gap-x-2">
                  <a className="font-mono underline underline-offset-2" href={`https://osv.dev/vulnerability/${encodeURIComponent(v.id)}`} target="_blank" rel="noopener noreferrer">{v.aliases?.[0] ?? v.id}</a>
                  <span className="text-coffee-700">{v.summary}</span>
                  {v.fixed && <span className="text-moss">fixed in {v.fixed}</span>}
                </li>
              ))}
            </ul>
          )}

          {info.steps?.length > 0 && (
            <div>
              <p className="text-xs font-mono uppercase tracking-wide text-coffee-600 mb-1">How to fix it</p>
              <ol className="list-decimal pl-5 space-y-1 text-coffee-700">{info.steps.map((s) => <li key={s}>{s}</li>)}</ol>
            </div>
          )}

          {fixes.length > 0 && (
            <div>
              <div className="flex flex-wrap gap-1.5 mb-2" role="tablist" aria-label="Fix for your stack">
                {fixes.map((f, i) => (
                  <button
                    key={f.label}
                    type="button"
                    role="tab"
                    aria-selected={tab === i}
                    onClick={() => setTab(i)}
                    className={`text-xs px-2.5 py-1.5 rounded-full border ${tab === i ? 'border-ink bg-ink text-cream' : 'border-coffee-200 text-coffee-700'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <pre className="code-surface text-xs rounded-lg p-3 overflow-x-auto whitespace-pre"><code>{fixes[Math.min(tab, fixes.length - 1)].code}</code></pre>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-coffee-600">
            {info.owasp && <span>OWASP Top 10: {info.owasp}</span>}
            {finding.location && <span className="font-mono break-all">{finding.location}</span>}
          </div>

          {info.learn && (
            <Link to={info.learn.path} className="inline-flex items-center gap-1.5 text-sm text-moss underline underline-offset-2">
              <GraduationCap size={15} /> Learn why this matters: {info.learn.label}
            </Link>
          )}

          {onStatus && (
            <div>
              <label htmlFor={`${bodyId}-status`} className="text-xs text-coffee-700 mr-2">Status</label>
              <select
                id={`${bodyId}-status`}
                value={finding.status}
                onChange={(e) => onStatus(finding.id, e.target.value)}
                className="text-sm bg-cream border border-coffee-200 rounded-lg px-2 py-1.5"
              >
                {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <p className="text-xs text-coffee-600 mt-1">Marking it fixed does not change this scan’s score. Run a new scan to confirm the fix.</p>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
