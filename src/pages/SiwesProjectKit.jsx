import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Check, Download, MessageSquareQuote } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../components/useProgress';
import SiwesLocked from '../components/SiwesLocked';
import { usePageTitle } from '../utils/usePageTitle';
import { downloadText } from '../utils/downloadText';
import { trackMeta } from '../data/trackMeta';
import { canSeeSiwes } from '../data/siwesChecklist';
import {
  SIWES_KITS_STORAGE_KEY, buildKitWriteup, buildPermissionRequest, getSiwesKit, kitStepId, kitSteps,
} from '../data/siwesProjectKits';

const SECURITY = trackMeta.security;
const ROOM_TITLES = Object.fromEntries(SECURITY.moduleIndex.map(m => [m.id, m.title]));
const TEXT = 'text/plain;charset=utf-8';

/** `/siwes/projects/:kitId` — one SIWES project kit. */
export default function SiwesProjectKit() {
  const { kitId } = useParams();
  const kit = getSiwesKit(kitId);
  usePageTitle(kit ? kit.title : 'SIWES project kit');
  const { profile, authLoading } = useAuth();
  const progress = useProgress(SIWES_KITS_STORAGE_KEY, { timestamped: true });
  const rooms = useProgress(SECURITY.storageKey);

  if (authLoading) return null;
  if (!canSeeSiwes(profile)) return <SiwesLocked title="SIWES project kits" />;

  const back = (
    <Link to="/siwes/projects" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-coffee-700 hover:text-ember">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All project kits
    </Link>
  );

  if (!kit) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {back}
        <h1 className="display-heading text-3xl text-ink">Project kit not found</h1>
        <p className="mt-2 text-coffee-700">That kit does not exist. Pick one from the list.</p>
      </div>
    );
  }

  const steps = kitSteps(kit);
  const done = steps.filter(step => progress.isComplete(kitStepId(kit, step))).length;
  const toggle = (id) => (progress.isComplete(id) ? progress.markIncomplete(id) : progress.markComplete(id));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {back}

      <header className="mb-6">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">
          SIWES project kit · {kit.time} · {kit.direction}
        </p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">{kit.title}</h1>
        <p className="mt-2 text-coffee-700">{kit.summary}</p>
        <p className="mt-1 text-sm text-coffee-500">Good for: {kit.goodFor}</p>
      </header>

      <section aria-labelledby="ask" className="mb-6 flex gap-3 rounded-2xl border border-coffee-200 bg-paper px-4 py-4">
        <MessageSquareQuote className="mt-0.5 h-5 w-5 shrink-0 text-ember" aria-hidden="true" />
        <div>
          <h2 id="ask" className="font-display text-base font-bold text-ink">What to ask your supervisor</h2>
          <p className="mt-1 text-coffee-700">“{kit.ask}”</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadText(`siwes-${kit.id}-permission.txt`, buildPermissionRequest(kit), TEXT)}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-cream hover:bg-coffee-700"
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Permission request
            </button>
            <button
              type="button"
              onClick={() => downloadText(`siwes-${kit.id}-writeup.txt`, buildKitWriteup(kit), TEXT)}
              className="inline-flex items-center gap-1.5 rounded-full border border-coffee-300 px-4 py-2 text-sm font-semibold text-ink hover:border-ember hover:text-ember"
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Write-up template
            </button>
          </div>
        </div>
      </section>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <section aria-labelledby="will" className="rounded-2xl border border-moss/30 bg-moss/5 px-4 py-4">
          <h2 id="will" className="font-display text-base font-bold text-ink">You will</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-coffee-700">
            {kit.will.map(line => (
              <li key={line} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-moss" aria-hidden="true" /> {line}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="will-not" className="rounded-2xl border border-rust/30 bg-rust/5 px-4 py-4">
          <h2 id="will-not" className="font-display text-base font-bold text-ink">You will not</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-coffee-700">
            {kit.willNot.map(line => (
              <li key={line} className="flex gap-2">
                <Ban className="mt-0.5 h-4 w-4 shrink-0 text-rust" aria-hidden="true" /> {line}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="prepare" className="mb-6">
        <h2 id="prepare" className="font-display text-base font-bold text-ink">Prepare first</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {kit.prepare.map(id => (
            <li key={id}>
              <Link
                to={`/tracks/security/${id}`}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${
                  rooms.isComplete(id)
                    ? 'border-moss/40 bg-moss/10 text-moss'
                    : 'border-coffee-200 bg-paper text-coffee-700 hover:border-ember hover:text-ember'
                }`}
              >
                {rooms.isComplete(id) && <Check className="h-3 w-3" aria-hidden="true" />}
                {ROOM_TITLES[id]}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="steps">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 id="steps" className="font-display text-base font-bold text-ink">Steps</h2>
          <p className="font-mono text-xs text-coffee-500">{done}/{steps.length}</p>
        </div>
        <ol className="divide-y divide-coffee-200 overflow-hidden rounded-2xl border border-coffee-200 bg-cream">
          {steps.map((step, i) => {
            const id = kitStepId(kit, step);
            const inputId = `kit-${kit.id}-${step.id}`;
            const isDone = progress.isComplete(id);
            return (
              <li key={step.id} className="flex gap-3 px-4 py-3">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={isDone}
                  onChange={() => toggle(id)}
                  className="mt-1 h-5 w-5 shrink-0 accent-moss"
                />
                <label htmlFor={inputId} className={`text-sm ${isDone ? 'text-coffee-500 line-through' : 'text-ink'}`}>
                  <span className="mr-1.5 font-mono text-xs text-coffee-500">{i + 1}.</span>
                  {step.text}
                </label>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-coffee-700">
          <span className="font-semibold text-ink">You hand over: </span>{kit.deliverable}
        </p>
      </section>

      <p className="mt-8 text-xs text-coffee-500">
        Student-built guidance. Your supervisor decides what you may do at your placement.
        Areté is independent of the University of Uyo.
      </p>
    </div>
  );
}
