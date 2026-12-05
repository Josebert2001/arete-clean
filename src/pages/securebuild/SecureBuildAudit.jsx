import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ArrowLeft, ArrowRight, CreditCard } from 'lucide-react';
import { usePageTitle } from '../../utils/usePageTitle';
import {
  WIZARD_STEPS, TOTAL_MINUTES, stepProgress, clampStep, cleanCompleted, minutesLeft, buildFixPlan,
} from '../../data/securebuild/auditWizard';
import { SEVERITY_ORDER, SEVERITY_LABEL } from '../../data/securebuild/findings';
import { severityCounts } from '../../data/securebuild/score';
import {
  useProject, useChecklistAnswers, useScanFindings, useWizardProgress,
} from '../../components/securebuild/useSecureBuild';
import WizardItem from '../../components/securebuild/WizardItem';
import ThreatModelForm from '../../components/securebuild/ThreatModelForm';
import FixPlan from '../../components/securebuild/FixPlan';
import { GradePill, SbLoading, SbNotice, SbPage } from '../../components/securebuild/SbUi';

const answersOf = (responses) => Object.fromEntries(Object.entries(responses).map(([k, r]) => [k, r.answer]));

// Step 5's look at what the Phase 1 scanner already found.
function ScanSummary({ projectId, scan, findings }) {
  if (!scan) {
    return (
      <p className="text-sm text-coffee-700 bg-cream border border-coffee-200 rounded-xl p-4 mb-4">
        You have not run a check yet. <Link to={`/securebuild/projects/${projectId}`} className="underline underline-offset-2">Upload your code or connect your GitHub repo</Link> and
        SecureBuild will check your dependencies for known vulnerabilities and look for leaked keys. You can come back here — your place is saved.
      </p>
    );
  }
  const of = (type) => findings.rows.filter((f) => f.check_type === type);
  const counts = severityCounts(findings.rows.filter((f) => f.status === 'open'));
  return (
    <div className="bg-cream border border-coffee-200 rounded-xl p-4 mb-4 text-sm">
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <p className="font-medium text-ink">Your latest scan</p>
        <GradePill grade={scan.grade} score={scan.score} />
      </div>
      {findings.status === 'error' ? (
        <p className="text-rust" role="alert">Could not load that scan’s findings.</p>
      ) : (
        <>
          <p className="text-coffee-700">
            Vulnerable dependencies: <strong>{of('dependencies').length}</strong> · Leaked secrets: <strong>{of('secrets').length}</strong> · Everything else: <strong>{findings.rows.length - of('dependencies').length - of('secrets').length}</strong>
          </p>
          <p className="text-xs text-coffee-600 mt-1">
            Open findings by severity: {SEVERITY_ORDER.filter((s) => s !== 'info').map((s) => `${SEVERITY_LABEL[s]} ${counts[s]}`).join(' · ')}. They are all in your fix plan at step 8.
          </p>
        </>
      )}
    </div>
  );
}

// /securebuild/projects/:id/audit — the eight-step guided self-audit. Every
// answer and the current step are saved as you go, so a builder can stop at
// any point and come back to the same place.
export default function SecureBuildAudit() {
  const { id } = useParams();
  const { status: projectStatus, project, scans } = useProject(id);
  const wizard = useWizardProgress(id);
  const answers = useChecklistAnswers(id, 'wizard');
  const payments = useChecklistAnswers(id, 'payments');
  const iot = useChecklistAnswers(id, 'iot');
  const latest = (scans ?? []).find((s) => s.status === 'done');
  const findings = useScanFindings(latest, null);
  const [navError, setNavError] = useState('');
  usePageTitle(project ? `Security audit — ${project.name}` : 'Security audit — SecureBuild');

  const back = { to: `/securebuild/projects/${id}`, label: project?.name ?? 'Project' };
  if ([projectStatus, wizard.status, answers.status].includes('loading')) return <SbLoading />;
  if (projectStatus !== 'ready') return <SbPage back={{ to: '/securebuild/projects', label: 'Your projects' }}><SbNotice status={projectStatus} /></SbPage>;
  const failed = [wizard.status, answers.status].find((s) => s !== 'ready');
  if (failed) return <SbPage back={back}><SbNotice status={failed} /></SbPage>;

  const current = clampStep(wizard.progress.current_step);
  const completed = cleanCompleted(wizard.progress.completed_steps);
  const step = WIZARD_STEPS[current - 1];
  const left = minutesLeft(completed);

  const goTo = async (n, markDone = false) => {
    setNavError('');
    const nextCompleted = markDone ? cleanCompleted([...completed, current]) : completed;
    const err = await wizard.save({ current_step: clampStep(n), completed_steps: nextCompleted });
    if (err) { setNavError(err); return; }
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const plan = current === 8
    ? buildFixPlan({
      answers: answersOf(answers.responses),
      paymentAnswers: payments.status === 'ready' ? answersOf(payments.responses) : {},
      iotAnswers: iot.status === 'ready' ? answersOf(iot.responses) : {},
      findings: findings.rows,
      threat: wizard.progress.threat_model,
    })
    : null;
  const { answered, total } = stepProgress(step, answersOf(answers.responses));

  return (
    <SbPage back={back}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">Guided security audit</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3 break-words">Audit {project.name}</h1>
      <p className="text-coffee-700 leading-relaxed mb-5">
        Eight short steps, about {TOTAL_MINUTES} minutes in all. Everything saves as you go — stop whenever you like and you will come back to the same step.
        {completed.length > 0 && left > 0 && ` About ${left} minutes left.`}
      </p>

      <nav aria-label="Audit steps" className="mb-6">
        <ol className="flex flex-wrap gap-2">
          {WIZARD_STEPS.map((s) => {
            const done = completed.includes(s.n);
            const here = s.n === current;
            return (
              <li key={s.n}>
                <button
                  type="button"
                  onClick={() => goTo(s.n)}
                  aria-current={here ? 'step' : undefined}
                  className={`text-xs px-3 py-2 rounded-full border inline-flex items-center gap-1.5 min-h-[40px] min-w-[40px] justify-center ${here ? 'bg-ink text-cream border-ink' : done ? 'border-moss text-moss bg-cream' : 'border-coffee-200 text-coffee-700 bg-cream'}`}
                >
                  {done ? <Check size={13} aria-hidden="true" /> : <span aria-hidden="true">{s.n}</span>}
                  {/* On a phone only the current step shows its title; the others are numbers. */}
                  <span className={here ? '' : 'sr-only sm:not-sr-only'}>{s.title}</span>
                  {done && <span className="sr-only">(done)</span>}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="text-xs text-coffee-600 mt-2">{completed.length} of {WIZARD_STEPS.length} steps done</p>
      </nav>

      <section aria-labelledby="sb-audit-step" className="bg-paper border border-coffee-200 rounded-2xl p-5 sm:p-6 mb-5">
        <p className="text-xs font-mono uppercase tracking-wide text-coffee-600 mb-1">Step {step.n} of {WIZARD_STEPS.length} · about {step.minutes} min</p>
        <h2 id="sb-audit-step" className="font-display text-2xl font-bold text-ink mb-2">{step.title}</h2>
        <p className="text-sm text-coffee-700 leading-relaxed mb-5">{step.intro}</p>

        {step.key === 'threat' && (
          <ThreatModelForm key={id} initial={wizard.progress.threat_model} onSave={(threat_model) => wizard.save({ threat_model })} />
        )}

        {step.usesScan && <ScanSummary projectId={id} scan={latest} findings={findings} />}

        {step.items.length > 0 && (
          <>
            <p className="text-xs text-coffee-600 mb-3" aria-live="polite">{answered} of {total} answered</p>
            <ol className="space-y-3">
              {step.items.map((item) => (
                <WizardItem key={item.key} item={item} response={answers.responses[item.key]} onAnswer={answers.save} />
              ))}
            </ol>
          </>
        )}

        {step.key === 'plan' && (
          <>
            <p className="text-sm text-coffee-700 mb-4 flex items-start gap-2">
              <CreditCard size={16} className="shrink-0 mt-0.5 text-coffee-600" aria-hidden="true" />
              <span>Your <Link to={`/securebuild/projects/${id}/payments`} className="underline underline-offset-2">Payment checks</Link>{project.type === 'iot_device' && <> and <Link to={`/securebuild/projects/${id}/iot`} className="underline underline-offset-2">IoT device checks</Link></>} answers are included here too.</span>
            </p>
            <FixPlan project={project} plan={plan} hasScan={Boolean(latest)} />
          </>
        )}
      </section>

      {navError && <p className="text-sm text-rust mb-3" role="alert">{navError}</p>}
      <div className="flex flex-wrap justify-between gap-3">
        {current > 1
          ? <button type="button" className="btn-ghost text-sm" onClick={() => goTo(current - 1)}><ArrowLeft size={14} /> Back</button>
          : <span />}
        {current < WIZARD_STEPS.length ? (
          <button type="button" className="btn-primary text-sm" onClick={() => goTo(current + 1, true)}>
            Mark step done and continue <ArrowRight size={14} />
          </button>
        ) : !completed.includes(8) && (
          <button type="button" className="btn-primary text-sm" onClick={() => goTo(8, true)}>
            <Check size={14} /> Finish the audit
          </button>
        )}
      </div>
    </SbPage>
  );
}
