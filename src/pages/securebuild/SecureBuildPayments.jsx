import { useParams } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { usePageTitle } from '../../utils/usePageTitle';
import { PAYMENT_ITEMS, FINDING_ITEM, paymentScore, paymentGaps } from '../../data/securebuild/paymentChecks';
import { useProject, useChecklistAnswers, useScanFindings } from '../../components/securebuild/useSecureBuild';
import PaymentItem from '../../components/securebuild/PaymentItem';
import { SbLoading, SbNotice, SbPage } from '../../components/securebuild/SbUi';

// /securebuild/projects/:id/payments — the Paystack / Flutterwave checklist:
// six checks answered by the builder, the payment findings of the latest scan
// pinned to the check they break, and WRONG / RIGHT code per stack.
export default function SecureBuildPayments() {
  const { id } = useParams();
  const { status: projectStatus, project, scans } = useProject(id);
  const { status, responses, save } = useChecklistAnswers(id, 'payments');
  // The newest finished scan that looked at code — a live-site-only scan has
  // no payment findings to offer, and must not read as "nothing found".
  const latest = (scans ?? []).find((s) => s.status === 'done' && (s.sources ?? []).some((x) => x === 'upload' || x === 'repo'));
  const findings = useScanFindings(latest, 'payments');
  usePageTitle(project ? `Payment checks — ${project.name}` : 'Payment checks — SecureBuild');

  const back = { to: `/securebuild/projects/${id}`, label: project?.name ?? 'Project' };
  if (projectStatus === 'loading' || status === 'loading') return <SbLoading />;
  if (projectStatus !== 'ready') return <SbPage back={{ to: '/securebuild/projects', label: 'Your projects' }}><SbNotice status={projectStatus} /></SbPage>;
  if (status !== 'ready') return <SbPage back={back}><SbNotice status={status} /></SbPage>;

  const answers = Object.fromEntries(Object.entries(responses).map(([k, r]) => [k, r.answer]));
  const { inPlace, answered, total, score } = paymentScore(answers);
  const gaps = paymentGaps(answers).slice(0, 3);
  const byItem = {};
  for (const f of findings.rows) {
    const key = FINDING_ITEM[f.finding_key];
    if (key) (byItem[key] ??= []).push(f);
  }
  const flagged = Object.keys(byItem).length;

  return (
    <SbPage back={back}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">Paystack · Flutterwave</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3 break-words">Payment checks</h1>
      <p className="text-coffee-700 leading-relaxed mb-6">
        The {total} mistakes that most often cost Nigerian products real money: leaked secret keys, fake webhooks,
        payments trusted from the browser, wrong amounts, double credits and test keys in production. Answer for {project.name};
        open any check for wrong and right code in Node/Express, Laravel and Django. Answers save as you go.
      </p>

      <section aria-labelledby="sb-pay-score" className="bg-paper border border-coffee-200 rounded-2xl p-5 mb-6 sm:sticky sm:top-20 z-10">
        <h2 id="sb-pay-score" className="sr-only">How many checks are in place</h2>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="font-display text-4xl font-bold text-ink" aria-live="polite">{inPlace}<span className="text-lg text-coffee-600"> of {total} in place</span></p>
          <p className="text-sm text-coffee-600">{answered} of {total} answered</p>
        </div>
        <div className="h-2 bg-coffee-100 rounded-full mt-3 overflow-hidden" aria-hidden="true">
          <div className="h-full bg-moss rounded-full transition-all" style={{ width: `${score}%` }} />
        </div>
        {answered > 0 && gaps.length > 0 && (
          <p className="text-sm text-coffee-700 mt-3">
            <span className="font-medium text-ink">Start with: </span>
            {gaps.map((g) => g.title).join(' · ')}
          </p>
        )}
        <p className="text-xs text-coffee-600 mt-3">
          {!latest && 'Upload your code or connect a GitHub repo on the project page, and the scan will check your payment code too.'}
          {latest && findings.status === 'ready' && (flagged
            ? `Your latest code scan flagged ${flagged} of these checks — see the notes below.`
            : 'Your latest code scan found no payment problems in the code it was given. Your answers still matter: a backend in another repository is invisible to it.')}
          {latest && findings.status === 'error' && 'Could not load your latest code scan’s payment findings.'}
        </p>
      </section>

      <ol className="space-y-3">
        {PAYMENT_ITEMS.map((item, i) => (
          <PaymentItem key={item.key} index={i} item={item} response={responses[item.key]} findings={byItem[item.key]} onAnswer={save} />
        ))}
      </ol>

      <p className="flex items-start gap-2 text-xs text-coffee-600 mt-6">
        <CreditCard size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
        Provider details were checked against Paystack’s and Flutterwave’s public documentation. Check their current docs before you ship a change.
      </p>
    </SbPage>
  );
}
