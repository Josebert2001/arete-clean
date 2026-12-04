import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../components/useProgress';
import SiwesLocked from '../components/SiwesLocked';
import { usePageTitle } from '../utils/usePageTitle';
import { canSeeSiwes } from '../data/siwesChecklist';
import { SIWES_KITS, SIWES_KITS_STORAGE_KEY, kitStepId, kitSteps } from '../data/siwesProjectKits';

const HOW_IT_WORKS = [
  'Pick the kit that suits your placement.',
  'Download the permission request and get it signed before you start.',
  'Work through the steps with your supervisor.',
  'Fill in the write-up. It becomes a chapter of your SIWES report and a piece for your portfolio.',
];

/** `/siwes/projects` — the list of SIWES project kits. */
export default function SiwesProjects() {
  usePageTitle('SIWES project kits');
  const { profile, authLoading } = useAuth();
  const kits = useProgress(SIWES_KITS_STORAGE_KEY, { timestamped: true });

  if (authLoading) return null;
  if (!canSeeSiwes(profile)) return <SiwesLocked title="SIWES project kits" />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link to="/siwes" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-coffee-700 hover:text-ember">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> SIWES checklist
      </Link>

      <header className="mb-6">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">
          300 Level · Cybersecurity · CYB 311
        </p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">SIWES project kits</h1>
        <p className="mt-2 text-coffee-700">
          Placed in a general IT office rather than a security team? Ask your supervisor
          for one of these. Each is a small, safe security project you can finish in a week
          or two, and it gives you real security work to write about.
        </p>
      </header>

      <section aria-labelledby="how-it-works" className="mb-8 rounded-2xl border border-coffee-200 bg-paper px-4 py-4">
        <h2 id="how-it-works" className="font-display text-base font-bold text-ink">How it works</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-coffee-700">
          {HOW_IT_WORKS.map(line => <li key={line}>{line}</li>)}
        </ol>
        <p className="mt-3 text-sm font-semibold text-rust">
          Every kit only looks and records. You never scan, test or change a system, and
          nothing starts until your supervisor has signed.
        </p>
      </section>

      <ul className="space-y-3">
        {SIWES_KITS.map(kit => {
          const steps = kitSteps(kit);
          const done = steps.filter(step => kits.isComplete(kitStepId(kit, step))).length;
          const finished = done === steps.length;
          return (
            <li key={kit.id}>
              <Link
                to={`/siwes/projects/${kit.id}`}
                className="flex items-center gap-4 rounded-2xl border border-coffee-200 bg-cream px-4 py-4 hover:border-ember"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-display text-lg font-bold text-ink">
                    {finished && <CheckCircle2 className="h-4 w-4 text-moss" aria-hidden="true" />}
                    {kit.title}
                  </p>
                  <p className="mt-1 text-sm text-coffee-700">{kit.summary}</p>
                  <p className="mt-2 font-mono text-xs text-coffee-500">
                    {kit.time} · {kit.direction} · {done > 0 ? `${done} of ${steps.length} steps done` : `${steps.length} steps`}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-coffee-500" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 text-xs text-coffee-500">
        Student-built guidance. Your supervisor decides what you may do at your placement.
        Areté is independent of the University of Uyo.
      </p>
    </div>
  );
}
