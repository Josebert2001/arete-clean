import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Scale } from 'lucide-react';
import { usePageTitle } from '../../utils/usePageTitle';
import {
  NDPA_ITEMS, NDPA_DISCLAIMER, ndpaScore, ndpaLevel, ndpaProgress, ndpaGaps,
} from '../../data/securebuild/ndpaChecklist';
import { useProject, useNdpaResponses } from '../../components/securebuild/useSecureBuild';
import NdpaItem from '../../components/securebuild/NdpaItem';
import NdpaTemplates from '../../components/securebuild/NdpaTemplates';
import ReportButton from '../../components/securebuild/ReportButton';
import { SbLoading, SbNotice, SbPage } from '../../components/securebuild/SbUi';

const LEVEL_TONE = { moss: 'text-moss', ember: 'text-ember', rust: 'text-rust' };
// Checklist template names → the template panel's tabs.
const TEMPLATE_TAB = { privacy: 'privacy', consent: 'consent', breach: 'breach-ndpc' };

// /securebuild/projects/:id/ndpa — the NDPA 2023 readiness checklist for one
// product: answers save as you go, the score updates live, templates below.
export default function SecureBuildNdpa() {
  const { id } = useParams();
  const { status: projectStatus, project } = useProject(id);
  const { status, responses, save } = useNdpaResponses(id);
  const [templateTab, setTemplateTab] = useState('privacy');
  const templatesRef = useRef(null);
  usePageTitle(project ? `NDPA checklist — ${project.name}` : 'NDPA checklist — SecureBuild');

  const back = { to: `/securebuild/projects/${id}`, label: project?.name ?? 'Project' };
  if (projectStatus === 'loading' || status === 'loading') return <SbLoading />;
  if (projectStatus !== 'ready') return <SbPage back={{ to: '/securebuild/projects', label: 'Your projects' }}><SbNotice status={projectStatus} /></SbPage>;
  if (status !== 'ready') return <SbPage back={back}><SbNotice status={status} /></SbPage>;

  const answers = Object.fromEntries(Object.entries(responses).map(([k, r]) => [k, r.answer]));
  const score = ndpaScore(answers);
  const level = ndpaLevel(score);
  const { answered, total } = ndpaProgress(answers);
  const gaps = ndpaGaps(answers).slice(0, 3);

  const openTemplate = (name) => {
    setTemplateTab(TEMPLATE_TAB[name] ?? 'privacy');
    templatesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <SbPage back={back}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">NDPA 2023 readiness</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3 break-words">Data protection checklist</h1>
      <p className="text-coffee-700 leading-relaxed mb-4">
        {NDPA_ITEMS.length} questions, in plain English, about how {project.name} handles personal data under the Nigeria Data Protection Act 2023.
        Answer honestly — “Not sure” counts as a gap until you check. Answers save as you go.
      </p>
      <p className="flex items-start gap-2 text-sm text-coffee-700 bg-paper border border-coffee-200 rounded-xl p-3 mb-6" role="note">
        <Scale size={16} className="shrink-0 mt-0.5 text-rust" aria-hidden="true" />
        <span>{NDPA_DISCLAIMER}</span>
      </p>

      <section aria-labelledby="sb-ndpa-score" className="bg-paper border border-coffee-200 rounded-2xl p-5 mb-6 sm:sticky sm:top-20 z-10">
        <h2 id="sb-ndpa-score" className="sr-only">Readiness score</h2>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="font-display text-4xl font-bold text-ink" aria-live="polite">{score}<span className="text-lg text-coffee-600">/100</span></p>
          <p className={`font-semibold ${LEVEL_TONE[level.tone]}`}>{level.label}</p>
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
        {answered > 0 && (
          <div className="mt-4">
            <ReportButton projectId={project.id} type="ndpa" label="Download PDF report" />
          </div>
        )}
      </section>

      <ol className="space-y-3 mb-8">
        {NDPA_ITEMS.map((item, i) => (
          <NdpaItem key={item.key} index={i} item={item} response={responses[item.key]} onAnswer={save} onTemplate={openTemplate} />
        ))}
      </ol>

      <section ref={templatesRef} aria-labelledby="sb-ndpa-templates" className="bg-paper border border-coffee-200 rounded-2xl p-5 sm:p-6 scroll-mt-24">
        <h2 id="sb-ndpa-templates" className="font-display text-xl font-bold text-ink mb-1">Templates</h2>
        <p className="text-sm text-coffee-700 mb-4">A privacy policy generator, consent wording and breach notices. Fill in your details, then copy or download.</p>
        <NdpaTemplates key={templateTab} productName={project.name} initialTab={templateTab} />
      </section>
    </SbPage>
  );
}
