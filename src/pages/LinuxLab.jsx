import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Clock, Download, Lightbulb, RotateCcw } from 'lucide-react';
import LinuxTerminal from '../components/LinuxTerminal';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../components/useProgress';
import {
  DIFFICULTY_LABEL, LINUX_LABS, LINUX_LABS_STORAGE_KEY, answerMatches, buildLabWriteup, getLab, labStatus, labTaskId,
} from '../data/linuxLabs';
import { pathwaysForLab } from '../data/careerPathways';
import { createMachine, SUPPORTED_COMMANDS } from '../utils/linuxShell';
import { downloadText } from '../utils/downloadText';
import { usePageTitle } from '../utils/usePageTitle';

// Notes are free text and stay on this device, keyed per account, like mission
// notes: progress blobs are synced and read by the tutor, and their shape is fixed.
const notesKey = (userId, labId) => `arete-lab-notes:${userId || 'local'}:${labId}`;
function readNotes(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    // Storage blocked (private mode): notes just start empty.
    return '';
  }
}

/** `/labs/:labId` */
export default function LinuxLab() {
  const { labId } = useParams();
  const lab = getLab(labId);
  usePageTitle(lab ? `${lab.title} · Linux lab` : 'Linux lab');
  if (!lab) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="display-heading text-3xl text-ink">That lab doesn’t exist</h1>
        <Link to="/labs" className="btn-primary mt-6 inline-flex">See all labs</Link>
      </div>
    );
  }
  // Keyed so moving between labs starts a fresh machine and fresh form state.
  return <LabWorkspace key={lab.id} lab={lab} />;
}

function LabWorkspace({ lab }) {
  const { user } = useAuth();
  const progress = useProgress(LINUX_LABS_STORAGE_KEY);
  const [machine, setMachine] = useState(() => createMachine(lab.machine()));
  const [terminalKey, setTerminalKey] = useState(0);
  const [answers, setAnswers] = useState({});
  const [wrong, setWrong] = useState({});
  const [hints, setHints] = useState({});
  const [notes, setNotes] = useState(() => readNotes(notesKey(user?.id, lab.id)));

  const status = labStatus(lab, progress.isComplete);
  const { markComplete } = progress;
  const labFinished = progress.isComplete(lab.id);

  // The lab id itself means "every task done", which pathways and the
  // portfolio read. Set from the ticks so it also catches up after a sync.
  useEffect(() => {
    if (status.finished && !labFinished) markComplete(lab.id);
  }, [status.finished, labFinished, markComplete, lab.id]);

  function checkState() {
    for (const task of lab.tasks) {
      if (task.check && !progress.isComplete(labTaskId(lab, task)) && task.check(machine)) markComplete(labTaskId(lab, task));
    }
  }

  function submitAnswer(e, task) {
    e.preventDefault();
    if (answerMatches(task, answers[task.id])) {
      markComplete(labTaskId(lab, task));
      setWrong((w) => ({ ...w, [task.id]: false }));
    } else setWrong((w) => ({ ...w, [task.id]: true }));
  }

  function reset() {
    setMachine(createMachine(lab.machine()));
    setTerminalKey((k) => k + 1);
  }

  function saveNotes(value) {
    setNotes(value);
    try {
      localStorage.setItem(notesKey(user?.id, lab.id), value);
    } catch (err) {
      console.warn('Lab notes could not be saved on this device:', err);
    }
  }

  const completedIds = lab.tasks.filter((t) => progress.isComplete(labTaskId(lab, t))).map((t) => labTaskId(lab, t));
  const index = LINUX_LABS.findIndex((l) => l.id === lab.id);
  const nextLab = LINUX_LABS[index + 1];
  const pathways = pathwaysForLab(lab.id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/labs" className="mb-5 inline-flex items-center gap-1 text-sm font-semibold text-coffee-700 hover:text-ember">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All labs
      </Link>
      <header className="mb-6 max-w-3xl">
        <p className="mb-2 flex flex-wrap items-center gap-x-3 font-mono text-xs uppercase tracking-widest text-coffee-500">
          <span>Linux lab {index + 1}</span>
          <span>{DIFFICULTY_LABEL[lab.difficulty]}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{lab.minutes} min</span>
        </p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">{lab.title}</h1>
        <p className="mt-3 text-coffee-700">{lab.scenario}</p>
        {pathways.length > 0 && (
          <p className="mt-2 text-sm text-coffee-600">
            Part of:{' '}
            {pathways.map((p, i) => (
              <span key={p.id}>{i > 0 && ' · '}<Link to={`/pathways/${p.id}`} className="underline underline-offset-4">{p.title}</Link></span>
            ))}
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-3">
          <LinuxTerminal key={terminalKey} machine={machine} onRan={checkState} label={`${machine.user}@${machine.hostname}`} />
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <button type="button" onClick={reset} className="btn-ghost inline-flex items-center gap-1.5">
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset machine
            </button>
            <span className="text-coffee-600">Tasks you finished stay finished after a reset.</span>
          </div>
          <details className="rounded-xl border border-coffee-200 bg-paper px-4 py-3 text-sm">
            <summary className="cursor-pointer font-semibold text-ink">Commands this lab understands</summary>
            <p className="mt-2 font-mono text-xs leading-relaxed text-coffee-700">{[...SUPPORTED_COMMANDS].sort().join('  ')}</p>
            <p className="mt-2 text-coffee-700">
              Pipes (<code>|</code>), redirects (<code>&gt;</code>, <code>&gt;&gt;</code>, <code>2&gt;/dev/null</code>),{' '}
              <code>&amp;&amp;</code> and quotes work as in bash. <code>man ls</code> gives a reminder of a command’s options.
              Tab completes file names; the arrow keys recall earlier commands.
            </p>
          </details>
        </div>

        <aside aria-labelledby="lab-tasks" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 id="lab-tasks" className="font-display text-xl font-bold text-ink">Tasks</h2>
            <span className="font-mono text-xs text-coffee-600">{status.done} of {status.total} done</span>
          </div>
          <ol className="space-y-3">
            {lab.tasks.map((task, i) => {
              const done = progress.isComplete(labTaskId(lab, task));
              const hint = hints[task.id] || 0;
              return (
                <li key={task.id} className={`rounded-xl border px-4 py-3 ${done ? 'border-moss/40 bg-moss/5' : 'border-coffee-200 bg-cream'}`}>
                  <p className="flex gap-2 text-sm text-ink">
                    {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-moss" aria-label="Done" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-coffee-400" aria-label="Not done" />}
                    <span><span className="font-semibold">{i + 1}.</span> {task.prompt}</span>
                  </p>
                  {!done && task.answer !== undefined && (
                    <form onSubmit={(e) => submitAnswer(e, task)} className="mt-3 flex gap-2">
                      <label htmlFor={`answer-${task.id}`} className="sr-only">Answer to task {i + 1}</label>
                      <input
                        id={`answer-${task.id}`}
                        value={answers[task.id] || ''}
                        onChange={(e) => { setAnswers((a) => ({ ...a, [task.id]: e.target.value })); setWrong((w) => ({ ...w, [task.id]: false })); }}
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        aria-invalid={wrong[task.id] || undefined}
                        aria-describedby={wrong[task.id] ? `wrong-${task.id}` : undefined}
                        className="min-w-0 flex-1 rounded-lg border border-coffee-200 bg-paper px-3 py-1.5 font-mono text-sm text-ink"
                        placeholder="Your answer"
                      />
                      <button type="submit" className="btn-primary px-3 py-1.5 text-sm">Check</button>
                    </form>
                  )}
                  {!done && task.check && <p className="mt-2 text-xs text-coffee-600">Checked automatically after each command.</p>}
                  {wrong[task.id] && <p id={`wrong-${task.id}`} role="alert" className="mt-2 text-xs text-rust">Not quite. Check your output again, or open the hint.</p>}
                  {!done && (
                    <div className="mt-2 text-xs">
                      {hint === 0 && (
                        <button type="button" onClick={() => setHints((h) => ({ ...h, [task.id]: 1 }))} className="inline-flex items-center gap-1 font-semibold text-coffee-700 underline underline-offset-4">
                          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" /> Hint
                        </button>
                      )}
                      {hint >= 1 && <p className="text-coffee-700"><Lightbulb className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />{task.hint}</p>}
                      {hint === 1 && (
                        <button type="button" onClick={() => setHints((h) => ({ ...h, [task.id]: 2 }))} className="mt-1 font-semibold text-coffee-700 underline underline-offset-4">
                          Show commands that work
                        </button>
                      )}
                      {hint >= 2 && <pre className="mt-1 whitespace-pre-wrap break-words rounded-md bg-paper px-2 py-1.5 font-mono text-coffee-800">{task.solution.join('\n')}</pre>}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {status.finished && (
            <section aria-labelledby="lab-debrief" className="rounded-xl border border-moss/40 bg-paper px-4 py-4">
              <h3 id="lab-debrief" className="font-display text-lg font-bold text-ink">Lab complete</h3>
              <p className="mt-2 text-sm text-coffee-700">{lab.debrief}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={() => downloadText(`arete-${lab.id}-writeup.md`, buildLabWriteup(lab, completedIds, notes))} className="btn-ghost inline-flex items-center gap-1.5 text-sm">
                  <Download className="h-4 w-4" aria-hidden="true" /> Download write-up
                </button>
                <Link to="/portfolio" className="btn-ghost text-sm">Add to my portfolio</Link>
                {nextLab && (
                  <Link to={`/labs/${nextLab.id}`} className="btn-primary inline-flex items-center gap-1.5 text-sm">
                    Next lab <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </section>
          )}

          <div>
            <label htmlFor="lab-notes" className="font-display text-base font-bold text-ink">Your notes</label>
            <p className="text-xs text-coffee-600">Kept on this device only. They go into your write-up download.</p>
            <textarea
              id="lab-notes"
              value={notes}
              onChange={(e) => saveNotes(e.target.value)}
              rows={5}
              className="mt-2 w-full rounded-lg border border-coffee-200 bg-paper px-3 py-2 font-mono text-xs text-ink"
              placeholder="Commands that worked, what the output meant, what you would do next…"
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
