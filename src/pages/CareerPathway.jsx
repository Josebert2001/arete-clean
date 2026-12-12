import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Briefcase, CheckCircle2, Circle, ClipboardList, Code2, FileText, Flag, Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLearningSources } from '../components/useLearningSources';
import { CERT_DISCLAIMER, getPathway, pathwayProgress, pathwayStepKey, stepDone } from '../data/careerPathways';
import { getLab } from '../data/linuxLabs';
import { trackMeta } from '../data/trackMeta';
import { usePageTitle } from '../utils/usePageTitle';

const ROOMS = Object.fromEntries(trackMeta.security.moduleIndex.map((m) => [m.id, m]));

const KIND = {
  room: { icon: Flag, label: 'Security room' },
  lab: { icon: Terminal, label: 'Linux lab' },
  module: { icon: Code2, label: 'Code module' },
  practice: { icon: ClipboardList, label: 'Worksheet' },
  read: { icon: BookOpen, label: 'Read' },
  project: { icon: FileText, label: 'Portfolio project' },
};

function stepInfo(step) {
  if (step.kind === 'room') {
    const room = ROOMS[step.id];
    return { title: room?.title ?? step.id, href: `/tracks/security/${step.id}`, meta: room ? `Room ${room.number} · ${room.hours} h` : '' };
  }
  if (step.kind === 'lab') {
    const lab = getLab(step.id);
    return { title: lab?.title ?? step.id, href: `/labs/${step.id}`, meta: lab ? `${lab.minutes} min · ${lab.tasks.length} tasks` : '' };
  }
  if (step.kind === 'module') {
    const track = trackMeta[step.track];
    const mod = track?.moduleIndex.find((m) => m.id === step.id);
    return { title: mod?.title ?? step.id, href: track ? track.detailPath(step.id) : null, meta: mod ? `${track.label} · Module ${mod.number} · ${mod.hours} h` : '' };
  }
  if (step.kind === 'practice') return { title: step.title, href: `/career/practice/${step.path}`, meta: 'Introductory, self-assessed' };
  return { title: step.title, href: null, meta: '' };
}

/** `/pathways/:pathwayId` */
export default function CareerPathway() {
  const { pathwayId } = useParams();
  const pathway = getPathway(pathwayId);
  usePageTitle(pathway ? `${pathway.title} pathway` : 'Career pathway');
  const { user } = useAuth();
  const { sources, toggleTick } = useLearningSources();

  if (!pathway) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="display-heading text-3xl text-ink">That pathway doesn’t exist</h1>
        <Link to="/pathways" className="btn-primary mt-6 inline-flex">See all pathways</Link>
      </div>
    );
  }

  const progress = pathwayProgress(pathway, sources);
  const next = progress.next && stepInfo(progress.next);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link to="/pathways" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-coffee-700 hover:text-ember">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All pathways
      </Link>

      <header className="mb-8">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-rust">{pathway.subtitle}</p>
        <h1 className="display-heading text-4xl text-ink sm:text-5xl">{pathway.title}</h1>
        <p className="mt-4 max-w-3xl text-lg text-coffee-700">{pathway.summary}</p>
      </header>

      {user && (
        <section aria-label="Your progress" className="code-surface mb-8 rounded-2xl p-6">
          <p className="code-surface-muted font-mono text-xs uppercase tracking-widest">Your progress</p>
          <p className="mt-2 font-display text-2xl">{progress.done} of {progress.total} steps</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
            <div className="h-full rounded-full bg-moss" style={{ width: `${progress.percent}%` }} />
          </div>
          {next ? (
            <p className="mt-4 text-sm">
              Next: {next.href ? <Link to={next.href} className="font-semibold underline underline-offset-4">{next.title}</Link> : <a href={`#step-${progress.next.id}`} className="font-semibold underline underline-offset-4">{next.title}</a>}
            </p>
          ) : (
            <p className="mt-4 text-sm">Every step done. Make sure your <Link to="/portfolio" className="font-semibold underline underline-offset-4">portfolio</Link> shows it.</p>
          )}
        </section>
      )}

      <div className="mb-10 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-coffee-200 bg-paper p-5">
          <h2 className="font-display text-lg font-bold text-ink">The work, day to day</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-coffee-700">
            {pathway.dayToDay.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </section>
        <section className="rounded-2xl border border-coffee-200 bg-paper p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink"><Briefcase className="h-4 w-4" aria-hidden="true" /> Roles to look for</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-coffee-700">
            {pathway.entryRoles.map((role) => <li key={role}>{role}</li>)}
          </ul>
        </section>
      </div>

      <ol className="space-y-8">
        {pathway.stages.map((stage, s) => (
          <li key={stage.id}>
            <h2 className="font-display text-2xl font-bold text-ink">
              <span className="mr-2 font-mono text-sm text-coffee-500">Stage {s + 1}</span>{stage.title}
            </h2>
            <p className="mt-1 text-coffee-700">{stage.goal}</p>
            <ul className="mt-4 space-y-2">
              {stage.steps.map((step) => {
                const info = stepInfo(step);
                const done = user && stepDone(pathway, step, sources);
                const Icon = KIND[step.kind].icon;
                const tickable = !['room', 'lab', 'module'].includes(step.kind);
                return (
                  <li key={step.id} id={`step-${step.id}`} className={`rounded-xl border px-4 py-3 ${done ? 'border-moss/40 bg-moss/5' : 'border-coffee-200 bg-cream'}`}>
                    <div className="flex items-start gap-3">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-coffee-500" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[11px] uppercase tracking-widest text-coffee-500">{KIND[step.kind].label}{info.meta ? ` · ${info.meta}` : ''}</p>
                        <p className="font-semibold text-ink">
                          {info.href ? <Link to={info.href} className="hover:text-ember">{info.title}</Link> : info.title}
                        </p>
                        {step.text && <p className="mt-1 text-sm text-coffee-700">{step.text}</p>}
                        {step.kind === 'project' && (
                          <div className="mt-1 text-sm text-coffee-700">
                            <p>{step.brief}</p>
                            <ul className="mt-1 list-disc pl-5">{step.include.map((line) => <li key={line}>{line}</li>)}</ul>
                            {step.from && <p className="mt-1 text-xs">Built on the lab: <Link to={`/labs/${step.from}`} className="underline underline-offset-4">{getLab(step.from)?.title}</Link></p>}
                          </div>
                        )}
                      </div>
                      {user && (tickable ? (
                        <button
                          type="button"
                          onClick={() => toggleTick(pathwayStepKey(pathway, step))}
                          aria-pressed={Boolean(done)}
                          className="shrink-0 rounded-lg border border-coffee-200 px-2.5 py-1 text-xs font-semibold text-coffee-700 hover:border-ink"
                        >
                          {done ? 'Done ✓' : 'Mark done'}
                        </button>
                      ) : done ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-moss" aria-label="Done" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-coffee-300" aria-label="Not done" />
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>

      <section className="mt-12 border-t border-coffee-200 pt-8">
        <h2 className="font-display text-xl font-bold text-ink">Certifications employers often list</h2>
        <ul className="mt-3 space-y-2 text-sm text-coffee-700">
          {pathway.certifications.map((c) => <li key={c.name}><span className="font-semibold text-ink">{c.name}.</span> {c.note}</li>)}
        </ul>
        <p className="mt-3 text-xs text-coffee-600">{CERT_DISCLAIMER}</p>
      </section>

      <section className="mt-8 rounded-2xl border border-coffee-200 bg-paper p-6">
        <h2 className="font-display text-xl font-bold text-ink">Show employers what you can do</h2>
        <p className="mt-2 text-sm text-coffee-700">
          Your portfolio collects the rooms and labs you finished and the projects you wrote, on a
          page you can share with a link. It is labelled as self-reported, because it is.
        </p>
        <Link to={user ? '/portfolio' : '/signin'} className="btn-primary mt-4 inline-flex">{user ? 'Build my portfolio' : 'Sign in to start'}</Link>
      </section>
    </div>
  );
}
