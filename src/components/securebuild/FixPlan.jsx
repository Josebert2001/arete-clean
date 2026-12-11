import { Link } from 'react-router-dom';
import { Download, GraduationCap } from 'lucide-react';
import { PRIORITY_LABEL, WIZARD_DISCLAIMER, entrySourceLabel, fixPlanText } from '../../data/securebuild/auditWizard';
import { SEVERITY_LABEL } from '../../data/securebuild/findings';
import ReportButton from './ReportButton';

const GROUP_TONE = { now: 'border-rust', next: 'border-ember', later: 'border-coffee-300' };

function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Step 8: the prioritised fix plan, on screen and as a download.
export default function FixPlan({ project, plan, hasScan }) {
  const slug = String(project.name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'project';

  return (
    <div>
      <dl className="grid grid-cols-3 gap-3 mb-5 text-center">
        {['now', 'next', 'later'].map((p) => (
          <div key={p} className={`bg-cream border-t-4 ${GROUP_TONE[p]} rounded-xl p-3`}>
            <dt className="text-xs text-coffee-700">{PRIORITY_LABEL[p]}</dt>
            <dd className="font-display text-2xl font-bold text-ink">{plan.counts[p]}</dd>
          </div>
        ))}
      </dl>

      {!hasScan && (
        <p className="text-sm text-coffee-700 bg-cream border border-coffee-200 rounded-xl p-3 mb-4">
          No finished scan yet, so this plan is built from your answers alone. <Link to={`/securebuild/projects/${project.id}`} className="underline underline-offset-2">Run a check</Link> to add what the scanner finds.
        </p>
      )}
      {plan.unanswered > 0 && (
        <p className="text-sm text-coffee-700 mb-4">{plan.unanswered} question{plan.unanswered === 1 ? ' is' : 's are'} not answered yet — unanswered questions are not in the plan.</p>
      )}

      {plan.entries.length === 0 ? (
        <p className="text-moss font-medium mb-4">Nothing to fix from your answers and latest scan. Run the audit again after every major release.</p>
      ) : (
        ['now', 'next', 'later'].map((p) => {
          const group = plan.entries.filter((e) => e.priority === p);
          if (!group.length) return null;
          return (
            <section key={p} aria-labelledby={`sb-plan-${p}`} className="mb-5">
              <h3 id={`sb-plan-${p}`} className="font-display text-lg font-bold text-ink mb-2">{PRIORITY_LABEL[p]} ({group.length})</h3>
              <ol className="space-y-2">
                {group.map((e) => (
                  <li key={e.id} className={`bg-cream border border-coffee-200 border-l-4 ${GROUP_TONE[p]} rounded-lg p-3 text-sm`}>
                    <p className="text-[11px] font-mono uppercase tracking-wide text-coffee-600">{SEVERITY_LABEL[e.severity] ?? 'Info'} · {entrySourceLabel(e)}</p>
                    <p className="font-semibold text-ink">{e.title}</p>
                    {e.fix && <p className="text-coffee-700 mt-1">{e.fix}</p>}
                    {e.learn && (
                      <Link to={e.learn.path} className="inline-flex items-center gap-1 text-xs text-moss underline underline-offset-2 mt-1">
                        <GraduationCap size={13} aria-hidden="true" /> {e.learn.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          );
        })
      )}

      <div className="flex flex-wrap gap-3 items-start">
        <button type="button" className="btn-ghost text-sm" onClick={() => downloadText(`${slug}-fix-plan.txt`, fixPlanText({ projectName: project.name, plan }))}>
          <Download size={14} /> Download as text
        </button>
        <ReportButton projectId={project.id} type="wizard" label="Download PDF" />
      </div>
      <p className="text-xs text-coffee-600 mt-4">{WIZARD_DISCLAIMER}</p>
    </div>
  );
}
