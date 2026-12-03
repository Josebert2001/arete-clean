import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, CheckCircle2, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../components/useProgress';
import { usePageTitle } from '../utils/usePageTitle';
import { trackMeta } from '../data/trackMeta';
import {
  SIWES_300, SIWES_CAVEATS, SIWES_PHASES, SIWES_STORAGE_KEY,
  allSiwesSteps, canSeeSiwes, parseLocalDate, phaseDueDate,
} from '../data/siwesChecklist';

const SECURITY = trackMeta.security;
const ROOM_TITLES = Object.fromEntries(SECURITY.moduleIndex.map(m => [m.id, m.title]));

const formatDate = (date) =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * SIWES readiness checklist for 300 Level Cybersecurity students: what to do,
 * in order, to get a placement and make it count. Static content
 * (src/data/siwesChecklist.js); ticks sync like any other progress record.
 */
export default function Siwes() {
  usePageTitle('SIWES checklist');
  const { profile, authLoading } = useAuth();
  const checklist = useProgress(SIWES_STORAGE_KEY);
  const rooms = useProgress(SECURITY.storageKey);

  if (authLoading) return null;

  if (!canSeeSiwes(profile)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="display-heading text-3xl text-ink">SIWES checklist</h1>
        <p className="mt-3 text-coffee-700">
          This checklist is for 300 Level Cybersecurity students. You can change your
          department or level any time in your profile.
        </p>
        <Link to="/profile" className="mt-5 inline-block text-sm font-semibold text-ember underline">
          Open my profile
        </Link>
      </div>
    );
  }

  const steps = allSiwesSteps();
  const doneCount = steps.filter(s => checklist.isComplete(s.id)).length;
  const nextStep = steps.find(s => !checklist.isComplete(s.id));
  const percent = Math.round((doneCount / steps.length) * 100);
  const siwesWindow = SIWES_300.window;

  const toggle = (id) => (checklist.isComplete(id) ? checklist.markIncomplete(id) : checklist.markComplete(id));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">
          300 Level · Cybersecurity · CYB 311
        </p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">Get ready for SIWES</h1>
        <p className="mt-2 text-coffee-700">
          Every step from finding out your dates to defending your report, in order.
          Tick each one off as you finish it.
        </p>
      </header>

      <section aria-label="Your progress" className="mb-6 rounded-2xl border border-coffee-200 bg-cream px-4 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-semibold text-ink">{doneCount} of {steps.length} steps done</p>
          <p className="font-mono text-sm text-coffee-500">{percent}%</p>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-coffee-100"
          role="progressbar"
          aria-label="Checklist progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={doneCount}
        >
          <div className="h-full rounded-full bg-moss transition-all" style={{ width: `${percent}%` }} />
        </div>
        {nextStep ? (
          <p className="mt-3 text-sm text-coffee-700">
            <span className="font-semibold text-ink">Next: </span>
            <a href={`#step-${nextStep.id}`} className="text-ember underline">{nextStep.title}</a>
          </p>
        ) : (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-moss">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Every step done. Now tell the next set what you learned.
          </p>
        )}
      </section>

      <section aria-label="Your SIWES dates" className="mb-8 flex gap-3 rounded-2xl border border-coffee-200 bg-paper px-4 py-4">
        <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-coffee-500" aria-hidden="true" />
        {siwesWindow ? (
          <p className="text-sm text-coffee-700">
            Your set's attachment runs from <span className="font-semibold text-ink">{formatDate(parseLocalDate(siwesWindow.start))}</span>
            {siwesWindow.end && <> to <span className="font-semibold text-ink">{formatDate(parseLocalDate(siwesWindow.end))}</span></>}.
            Confirm with your department if anything changes.
          </p>
        ) : (
          <p className="text-sm text-coffee-700">
            <span className="font-semibold text-ink">Your set's dates have not been announced yet.</span>{' '}
            Step 1 is to get them from your department SIWES coordinator. Until then, the
            timings below count back from whenever you start.
          </p>
        )}
      </section>

      <ol className="space-y-8">
        {SIWES_PHASES.map((phase, phaseIndex) => {
          const due = phaseDueDate(phase, siwesWindow);
          const phaseDone = phase.steps.filter(s => checklist.isComplete(s.id)).length;
          return (
            <li key={phase.id}>
              <section aria-labelledby={`phase-${phase.id}`}>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
                  <h2 id={`phase-${phase.id}`} className="font-display text-xl font-bold text-ink">
                    <span className="mr-2 font-mono text-sm text-coffee-500">{phaseIndex + 1}</span>
                    {phase.title}
                  </h2>
                  <p className="font-mono text-xs text-coffee-500">{phaseDone}/{phase.steps.length}</p>
                </div>
                <p className="mb-3 text-sm text-coffee-700">
                  {phase.when}
                  {due && <> · <span className="font-semibold text-ink">by {formatDate(due)}</span></>}
                </p>

                <ul className="divide-y divide-coffee-200 overflow-hidden rounded-2xl border border-coffee-200 bg-cream">
                  {phase.steps.map(step => {
                    const done = checklist.isComplete(step.id);
                    const inputId = `siwes-${step.id}`;
                    const roomsDone = step.rooms ? step.rooms.filter(id => rooms.isComplete(id)).length : 0;
                    return (
                      <li key={step.id} id={`step-${step.id}`} className={`flex gap-3 px-4 py-4 ${step.warning ? 'bg-rust/5' : ''}`}>
                        <input
                          id={inputId}
                          type="checkbox"
                          checked={done}
                          onChange={() => toggle(step.id)}
                          className="mt-1 h-5 w-5 shrink-0 accent-moss"
                        />
                        <div className="min-w-0">
                          <label htmlFor={inputId} className={`flex items-start gap-1.5 font-semibold ${done ? 'text-coffee-500 line-through' : 'text-ink'}`}>
                            {step.warning && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rust" aria-hidden="true" />}
                            {step.title}
                          </label>
                          <p className="mt-1 text-sm text-coffee-700">{step.detail}</p>

                          {step.rooms && (
                            <div className="mt-2">
                              <p className="font-mono text-xs text-coffee-500">
                                {roomsDone} of {step.rooms.length} rooms solved
                              </p>
                              <ul className="mt-1 flex flex-wrap gap-2">
                                {step.rooms.map(id => (
                                  <li key={id}>
                                    <Link
                                      to={`/tracks/security/${id}`}
                                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${
                                        rooms.isComplete(id)
                                          ? 'border-moss/40 bg-moss/10 text-moss'
                                          : 'border-coffee-200 bg-paper text-coffee-700 hover:border-ember hover:text-ember'
                                      }`}
                                    >
                                      {rooms.isComplete(id) && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                                      {ROOM_TITLES[id]}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {(step.links || step.external) && (
                            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                              {(step.links || []).map(l => (
                                <Link key={l.to} to={l.to} className="font-semibold text-ember underline">{l.label}</Link>
                              ))}
                              {step.external && (
                                <a
                                  href={step.external.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-ember underline"
                                >
                                  {step.external.label}
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span className="sr-only">(opens in a new tab)</span>
                                </a>
                              )}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </li>
          );
        })}
      </ol>

      <aside className="mt-8 rounded-2xl border border-coffee-200 bg-paper px-4 py-4">
        <h2 className="font-display text-base font-bold text-ink">Before you rely on this</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-coffee-700">
          {SIWES_CAVEATS.map(c => <li key={c}>{c}</li>)}
        </ul>
        <p className="mt-3 text-xs text-coffee-500">
          Last updated {SIWES_300.updated}. Areté is student-built and independent of the University of Uyo.
        </p>
      </aside>
    </div>
  );
}
