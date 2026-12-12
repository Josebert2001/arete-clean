import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Terminal } from 'lucide-react';
import { useProgress } from '../components/useProgress';
import { DIFFICULTY_LABEL, LINUX_LABS, LINUX_LABS_STORAGE_KEY, labStatus } from '../data/linuxLabs';
import { PATHWAYS } from '../data/careerPathways';
import { usePageTitle } from '../utils/usePageTitle';

const FILTERS = [{ id: 'all', label: 'All labs' }, ...PATHWAYS.map((p) => ({ id: p.id, label: p.title }))];
const pathwayTitle = (id) => PATHWAYS.find((p) => p.id === id)?.title ?? id;

/** `/labs` — the Linux lab catalogue. */
export default function LinuxLabs() {
  usePageTitle('Linux labs');
  const progress = useProgress(LINUX_LABS_STORAGE_KEY);
  const [filter, setFilter] = useState('all');
  const labs = filter === 'all' ? LINUX_LABS : LINUX_LABS.filter((lab) => lab.pathways.includes(filter));
  const finished = LINUX_LABS.filter((lab) => labStatus(lab, progress.isComplete).finished).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-rust">
          <Terminal className="h-4 w-4" aria-hidden="true" /> Hands-on
        </p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">Linux labs</h1>
        <p className="mt-3 max-w-2xl text-coffee-700">
          Investigate, audit and test real-world scenarios at a Linux prompt in your browser. Each
          lab is a simulated server with its own users, permissions, logs and processes. It works on
          a phone, needs no download and costs no data once the page has loaded.
        </p>
        <p className="mt-2 text-sm text-coffee-600">
          {finished > 0 ? `${finished} of ${LINUX_LABS.length} labs finished. ` : ''}
          Labs are part of the{' '}
          <Link to="/pathways" className="font-semibold text-ink underline underline-offset-4">career pathways</Link>.
        </p>
      </header>

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter labs by pathway">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${filter === f.id ? 'border-ink bg-ink text-cream' : 'border-coffee-200 text-coffee-700 hover:border-ink'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="space-y-3">
        {labs.map((lab) => {
          const status = labStatus(lab, progress.isComplete);
          return (
            <li key={lab.id}>
              <Link to={`/labs/${lab.id}`} className="flex items-center gap-4 rounded-2xl border border-coffee-200 bg-cream px-4 py-4 hover:border-ember">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-display text-lg font-bold text-ink">
                    {status.finished && <CheckCircle2 className="h-4 w-4 text-moss" aria-label="Finished" />}
                    {lab.title}
                  </p>
                  <p className="mt-1 text-sm text-coffee-700">{lab.summary}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-coffee-500">
                    <span>{DIFFICULTY_LABEL[lab.difficulty]}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{lab.minutes} min</span>
                    <span>{status.done > 0 && !status.finished ? `${status.done} of ${status.total} tasks` : `${status.total} tasks`}</span>
                    <span>{lab.pathways.map(pathwayTitle).join(' · ')}</span>
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-coffee-500" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 text-sm text-coffee-600">
        These machines are simulated, not virtual machines: the commands you need for each lab
        behave as they do on Ubuntu, and anything outside that says so plainly instead of
        pretending. Practise only here or on systems you have written permission to test.
      </p>
    </div>
  );
}
