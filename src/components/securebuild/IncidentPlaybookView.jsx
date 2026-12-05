import { AlertTriangle, Clock, ExternalLink, ShieldAlert } from 'lucide-react';
import {
  PHASES, RIGHT_NOW, DEADLINES, NGCERT, PLAYBOOK_DISCLAIMER,
} from '../../data/securebuild/incidentPlaybook';
import { breachNoticeToNdpc, breachNoticeToUsers } from '../../data/securebuild/ndpaTemplates';

// The incident playbook's words. No hooks, context or router — it is rendered
// a second time through renderToStaticMarkup at build (scripts/prerender.mjs),
// so a builder searching "I got hacked" from a phone gets the steps with no
// JavaScript at all. The live page passes `ticks`/`onTick` to make the steps
// tickable, and slots for the deadline clock and the template editor.
// Where each phase's step numbers start in the static list (1-based, running across phases).
const PHASE_START = PHASES.map((_, i) => PHASES.slice(0, i).reduce((sum, p) => sum + p.steps.length, 0));

function StaticTemplates() {
  return (
    <div className="space-y-4">
      {[['To the NDPC', breachNoticeToNdpc()], ['To affected users', breachNoticeToUsers()]].map(([label, text]) => (
        <div key={label}>
          <h3 className="font-medium text-ink mb-2">{label}</h3>
          <pre className="whitespace-pre-wrap break-words text-xs bg-cream border border-coffee-200 rounded-xl p-4 text-coffee-800 font-mono">{text}</pre>
        </div>
      ))}
    </div>
  );
}

function StepBody({ step }) {
  return (
    <>
      <p className="text-sm text-coffee-700 leading-relaxed mt-1">{step.body}</p>
      {step.deadline && (
        <p className="text-xs font-medium text-rust mt-2 inline-flex items-center gap-1.5">
          <Clock size={13} aria-hidden="true" /> 72 hours from when you became aware · {DEADLINES[step.deadline].law}
        </p>
      )}
      {step.contact === 'ngcert' && (
        <p className="text-sm text-coffee-700 mt-2">
          ngCERT: <a href={NGCERT.form} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 inline-flex items-center gap-1">incident report form <ExternalLink size={12} aria-hidden="true" /></a>
          {' '}or <a href={`mailto:${NGCERT.email}`} className="underline underline-offset-2 break-all">{NGCERT.email}</a>
        </p>
      )}
      {step.link && (
        <p className="text-sm mt-2"><a href={step.link.href} className="underline underline-offset-2 text-ink">{step.link.label}</a></p>
      )}
    </>
  );
}

export default function IncidentPlaybookView({ ticks = {}, onTick, clock, templates, toolbar }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <p className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-rust mb-3"><ShieldAlert size={16} aria-hidden="true" /> SecureBuild · Incident playbook</p>
      <h1 className="display-heading text-3xl sm:text-5xl text-ink mb-4">I got hacked. What now?</h1>
      <p className="text-coffee-700 leading-relaxed mb-6">
        A calm, step-by-step plan for Nigerian startups, freelancers and makers after a hack, a leaked key or a data leak:
        stop the damage, keep the evidence, rotate your keys, and tell the people the law says you must — within 72 hours.
      </p>

      {clock ?? (
        <p className="text-sm text-coffee-700 bg-paper border border-coffee-200 rounded-xl p-4 mb-6">
          <Clock size={14} className="inline mr-1.5 -mt-0.5" aria-hidden="true" />
          Both legal deadlines — the NDPC notice and the CERT report — run for 72 hours from when you <strong>became aware</strong> of the incident.
        </p>
      )}

      <section aria-labelledby="ir-now" className="bg-paper border-2 border-rust rounded-2xl p-5 mb-8">
        <h2 id="ir-now" className="font-display text-xl font-bold text-ink mb-3 flex items-center gap-2"><AlertTriangle size={18} className="text-rust" aria-hidden="true" /> Right now</h2>
        <ul className="space-y-2 text-sm text-coffee-800 list-disc pl-5">
          {RIGHT_NOW.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </section>

      {toolbar}

      {PHASES.map((phase, i) => (
        <section key={phase.id} aria-labelledby={`ir-${phase.id}`} className="mb-8">
          <h2 id={`ir-${phase.id}`} className="font-display text-2xl font-bold text-ink mb-3">{i + 1}. {phase.title}</h2>
          <ol className="space-y-3">
            {phase.steps.map((s, j) => {
              const n = PHASE_START[i] + j + 1;
              const id = `${phase.id}.${s.id}`;
              const inputId = `ir-step-${phase.id}-${s.id}`;
              return (
                <li key={id} className="bg-paper border border-coffee-200 rounded-xl p-4">
                  {onTick ? (
                    <div className="flex items-start gap-3">
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={Boolean(ticks[id])}
                        onChange={(e) => onTick(id, e.target.checked)}
                        className="mt-1 h-5 w-5 shrink-0 accent-moss"
                      />
                      <div className="min-w-0">
                        <label htmlFor={inputId} className={`font-medium text-ink ${ticks[id] ? 'line-through decoration-coffee-400' : ''}`}>{s.title}</label>
                        <StepBody step={s} />
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3 className="font-medium text-ink"><span className="text-coffee-500 font-mono text-xs mr-2">{n}</span>{s.title}</h3>
                      <StepBody step={s} />
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <section aria-labelledby="ir-templates" className="mb-8">
        <h2 id="ir-templates" className="font-display text-2xl font-bold text-ink mb-2">Notice templates</h2>
        <p className="text-sm text-coffee-700 mb-4">Fill in the blanks. Nothing you type here is saved or sent anywhere.</p>
        {templates ?? <StaticTemplates />}
      </section>

      <p className="text-xs text-coffee-600 leading-relaxed border-t border-coffee-200 pt-4">{PLAYBOOK_DISCLAIMER}</p>
    </div>
  );
}
