import { useParams } from 'react-router-dom';
import { usePageTitle } from '../../utils/usePageTitle';
import { checklistScore, checklistGaps } from '../../data/securebuild/checklistScore';
import { useProject, useChecklistAnswers, useScanFindings } from './useSecureBuild';
import ChecklistItem from './ChecklistItem';
import { SbLoading, SbNotice, SbPage } from './SbUi';

/**
 * A weighted Yes / No / Not sure checklist for one project (payments, IoT):
 * answers saved to sb_checklist_answers under `checklist`, the latest code
 * scan's findings of `checkType` pinned to the item they break, and a sticky
 * "x of n in place" score.
 *
 * `copy` = { eyebrow, title, intro(project, total), noScan, clean, footnote, Icon }
 */
export default function ChecklistPage({ checklist, checkType, items, findingItem, idPrefix, copy }) {
  const { id } = useParams();
  const { status: projectStatus, project, scans } = useProject(id);
  const { status, responses, save } = useChecklistAnswers(id, checklist);
  // The newest finished scan that looked at code — a live-site-only scan has
  // no code findings to offer, and must not read as "nothing found".
  const latest = (scans ?? []).find((s) => s.status === 'done' && (s.sources ?? []).some((x) => x === 'upload' || x === 'repo'));
  const findings = useScanFindings(latest, checkType);
  usePageTitle(project ? `${copy.title} — ${project.name}` : `${copy.title} — SecureBuild`);

  const back = { to: `/securebuild/projects/${id}`, label: project?.name ?? 'Project' };
  if (projectStatus === 'loading' || status === 'loading') return <SbLoading />;
  if (projectStatus !== 'ready') return <SbPage back={{ to: '/securebuild/projects', label: 'Your projects' }}><SbNotice status={projectStatus} /></SbPage>;
  if (status !== 'ready') return <SbPage back={back}><SbNotice status={status} /></SbPage>;

  const answers = Object.fromEntries(Object.entries(responses).map(([k, r]) => [k, r.answer]));
  const { inPlace, answered, total, score } = checklistScore(items, answers);
  const gaps = checklistGaps(items, answers).slice(0, 3);
  const byItem = {};
  for (const f of findings.rows) {
    const key = findingItem[f.finding_key];
    if (key) (byItem[key] ??= []).push(f);
  }
  const flagged = Object.keys(byItem).length;
  const scoreId = `${idPrefix}-score`;
  const { Icon } = copy;

  return (
    <SbPage back={back}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">{copy.eyebrow}</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3 break-words">{copy.title}</h1>
      <p className="text-coffee-700 leading-relaxed mb-6">{copy.intro(project, total)}</p>

      <section aria-labelledby={scoreId} className="bg-paper border border-coffee-200 rounded-2xl p-5 mb-6 sm:sticky sm:top-20 z-10">
        <h2 id={scoreId} className="sr-only">How many checks are in place</h2>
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
          {!latest && copy.noScan}
          {latest && findings.status === 'ready' && (flagged
            ? `Your latest code scan flagged ${flagged} of these checks — see the notes below.`
            : copy.clean)}
          {latest && findings.status === 'error' && 'Could not load your latest code scan’s findings.'}
        </p>
      </section>

      <ol className="space-y-3">
        {items.map((item, i) => (
          <ChecklistItem key={item.key} idPrefix={idPrefix} index={i} item={item} response={responses[item.key]} findings={byItem[item.key]} onAnswer={save} />
        ))}
      </ol>

      {copy.footnote && (
        <p className="flex items-start gap-2 text-xs text-coffee-600 mt-6">
          {Icon && <Icon size={14} className="shrink-0 mt-0.5" aria-hidden="true" />}
          {copy.footnote}
        </p>
      )}
    </SbPage>
  );
}
