import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, Loader2, LogOut, MessageSquare, Presentation } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useMyClasses } from '../components/useClassroom';
import { useProgress } from '../components/useProgress';
import { trackMeta } from '../data/trackMeta';
import { LINUX_LAB_MISSIONS, LINUX_LAB_PROGRESS_KEY } from '../data/linuxLabMissions';
import { LINUX_LAB_TASK_ID, classTaskById } from '../utils/classTasks';
import { classErrorMessage, normaliseJoinCode, JOIN_CODE_PATTERN } from '../utils/classroom';
import { usePageTitle } from '../utils/usePageTitle';
import { useLecturer } from '../components/useLecturer';

const security = trackMeta.security;

/**
 * /classroom — a student's tutorial classes: join with the tutor's code, see
 * today's tasks in order, read the tutor's notes, leave.
 *
 * The page says what the tutor sees before the student joins, not after.
 */
export default function Classroom() {
  usePageTitle('Classroom');
  const { status, classes, reload } = useMyClasses();
  const { isComplete } = useProgress(security.storageKey);
  const linuxLab = useProgress(LINUX_LAB_PROGRESS_KEY);
  const labDone = LINUX_LAB_MISSIONS.every(m => linuxLab.isComplete(m.id));
  // Lecturers, admins and approved class tutors: can_run_classes() in the database.
  const { canRunClasses: canTeach } = useLecturer();
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [message, setMessage] = useState(null); // { tone: 'error' | 'ok', text }

  const join = async (event) => {
    event.preventDefault();
    const clean = normaliseJoinCode(code);
    if (!JOIN_CODE_PATTERN.test(clean)) {
      setMessage({ tone: 'error', text: 'A class code is 6 letters and numbers, like K7QP3M.' });
      return;
    }
    setJoining(true);
    setMessage(null);
    const { data, error } = await supabase.rpc('student_join_class', { p_code: clean });
    setJoining(false);
    // A wrong code comes back as data, not an error (see student_join_class).
    if (error || data?.error) {
      setMessage({ tone: 'error', text: classErrorMessage(error ?? { code: 'P0002' }) });
      return;
    }
    setCode('');
    setMessage({ tone: 'ok', text: `You joined ${data?.title ?? 'the class'}.` });
    reload();
  };

  const leave = async (klass) => {
    const { error } = await supabase.rpc('student_leave_class', { p_class: klass.id });
    if (error) {
      setMessage({ tone: 'error', text: classErrorMessage(error) });
      return;
    }
    setMessage({ tone: 'ok', text: `You left ${klass.title}. Your work in it was deleted from the class.` });
    reload();
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">Tutorial classes</p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">Classroom</h1>
        <p className="mt-2 text-coffee-700">Join your tutor's class to get today's tasks and ask for help while you work.</p>
        {canTeach && (
          <Link to="/classroom/teach" className="btn-ghost mt-4 text-sm">
            <Presentation size={16} /> Run a class
          </Link>
        )}
      </header>

      {status === 'missing' ? (
        <p className="rounded-2xl border border-coffee-200 bg-cream px-4 py-6 text-coffee-700">
          Classes are not set up on this site yet.
        </p>
      ) : (
        <form onSubmit={join} className="mb-8 rounded-2xl border border-coffee-200 bg-cream p-4 sm:p-5">
          <label htmlFor="join-code" className="block font-display text-lg font-bold text-ink">Join a class</label>
          <p className="mt-1 flex gap-1.5 text-sm text-coffee-700">
            <Eye size={15} className="mt-0.5 shrink-0" />
            While a class is open, your tutor sees which of its tasks you opened, the steps you read to the end or ticked, your quiz score,
            the Linux Lab missions you solved, how many wrong flags or answers you tried (not what the wrong ones were) and when
            you say you're stuck. Never what you type into the Linux machine. Nothing else.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              id="join-code"
              value={code}
              onChange={event => setCode(normaliseJoinCode(event.target.value))}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="K7QP3M"
              className="w-40 rounded-lg border border-coffee-200 bg-paper px-3 py-2 font-mono text-lg uppercase tracking-widest text-ink"
            />
            <button type="submit" disabled={joining} className="btn-primary">
              {joining ? <Loader2 size={16} className="animate-spin" /> : null} Join
            </button>
          </div>
          {message && (
            <p role="status" className={`mt-2 text-sm ${message.tone === 'error' ? 'text-rust' : 'text-moss'}`}>{message.text}</p>
          )}
        </form>
      )}

      {status === 'loading' && (
        <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></div>
      )}
      {status === 'error' && (
        <p className="text-coffee-700">Could not load your classes. Check your connection and reload the page.</p>
      )}
      {status === 'ready' && classes.length === 0 && (
        <p className="text-sm text-coffee-600">You are not in an open class. Your tutor gives you the code in class.</p>
      )}

      <div className="space-y-6">
        {classes.map(klass => (
          <section key={klass.id} className="overflow-hidden rounded-2xl border border-coffee-200 bg-cream">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-coffee-200 px-4 py-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">{klass.title}</h2>
                <p className="text-sm text-coffee-700">Tutor: {klass.tutor}</p>
              </div>
              <button type="button" onClick={() => leave(klass)} className="btn-ghost text-sm">
                <LogOut size={15} /> Leave
              </button>
            </div>

            {(klass.messages ?? []).length > 0 && (
              <ul className="space-y-2 border-b border-coffee-200 px-4 py-3">
                {klass.messages.slice(0, 3).map(msg => (
                  <li key={msg.id} className="flex gap-2 text-sm text-ink">
                    <MessageSquare size={15} className="mt-0.5 shrink-0 text-coffee-600" />
                    <span><span className="font-semibold">{msg.to_me ? 'To you: ' : 'To the class: '}</span>{msg.body}</span>
                  </li>
                ))}
              </ul>
            )}

            {(klass.tasks ?? []).length === 0 ? (
              <p className="px-4 py-4 text-sm text-coffee-600">No tasks set yet. They appear here when your tutor adds them.</p>
            ) : (
              <ol className="divide-y divide-coffee-200">
                {klass.tasks.map((id, index) => {
                  const task = classTaskById.get(id);
                  const done = id === LINUX_LAB_TASK_ID ? labDone : isComplete(id);
                  return (
                    <li key={id}>
                      <Link to={task?.path ?? security.detailPath(id)} className="flex items-center gap-3 px-4 py-3 hover:bg-coffee-50">
                        <span className="w-6 font-mono text-xs text-coffee-600">{index + 1}</span>
                        <span className="flex-1 text-sm font-medium text-ink">
                          {task?.title ?? id}
                        </span>
                        {done && <CheckCircle2 size={16} className="text-moss" aria-label="Completed" />}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
