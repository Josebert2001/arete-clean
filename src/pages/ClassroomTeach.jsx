import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, HandHelping, Loader2, Lock, Plus, Send, Trash2, Unlock, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLecturer } from '../components/useLecturer';
import { CLASS_TASKS, classTaskById, classTaskTitle } from '../utils/classTasks';
import {
  BOARD_POLL_MS, cellState, classErrorMessage, indexCells, isMissingFunction, solvedCounts, stepLabel, timeAgo,
} from '../utils/classroom';
import { usePageTitle } from '../utils/usePageTitle';


const CELL_TONE = {
  solved:  'bg-moss/15 text-moss',
  claimed: 'bg-coffee-100 text-ink',
  flag:    'bg-rust/10 text-rust',
  quiz:    'bg-ember/15 text-ink',
  reading: 'bg-ember/10 text-ink',
  opened:  'bg-coffee-100 text-coffee-700',
  none:    'text-coffee-500',
};

/**
 * /classroom/teach and /classroom/teach/:classId — a tutor's classes and the
 * live board for one of them. The database is the guard: every call checks
 * that the caller created the class (tutor_* functions, migration
 * 20261216000000), so this page only decides what to show.
 */
export default function ClassroomTeach() {
  const { classId } = useParams();
  const { status, canRunClasses } = useLecturer();
  usePageTitle(classId ? 'Class board' : 'Run a class');

  if (status === 'loading') return <Centered><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></Centered>;
  if (status === 'error') return <Centered>Could not check your access. Reload the page.</Centered>;
  if (!canRunClasses) {
    return (
      <Centered>
        Running a class is for lecturers, admins and tutors an admin has approved. <Link to="/classroom" className="underline">Join a class instead</Link>.
      </Centered>
    );
  }
  return classId ? <ClassBoard classId={classId} /> : <ClassList />;
}

function Centered({ children }) {
  return <div className="mx-auto flex max-w-3xl justify-center px-6 py-24 text-center text-coffee-700">{children}</div>;
}

function ClassList() {
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', classes: [] });
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: err } = await supabase.rpc('tutor_my_classes');
      if (!active) return;
      if (err) setState({ status: isMissingFunction(err) ? 'missing' : 'error', classes: [] });
      else setState({ status: 'ready', classes: data ?? [] });
    })();
    return () => { active = false; };
  }, []);

  const create = async (event) => {
    event.preventDefault();
    if (title.trim().length < 3) {
      setError('Give the class a name of at least 3 characters.');
      return;
    }
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase.rpc('tutor_create_class', { p_title: title.trim() });
    setBusy(false);
    if (err) {
      setError(classErrorMessage(err));
      return;
    }
    navigate(`/classroom/teach/${data.id}`);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">Tutorial classes</p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">Run a class</h1>
        <p className="mt-2 text-coffee-700">
          Open a class, give students its code, set rooms as tasks and watch each student's progress as they work.
        </p>
      </header>

      {state.status === 'missing' ? (
        <p className="rounded-2xl border border-coffee-200 bg-cream px-4 py-6 text-coffee-700">
          Classes need the database update <code className="font-mono text-sm">20261216000000_tutorial_classes.sql</code>.
          Apply it in the Supabase SQL editor, then reload.
        </p>
      ) : (
        <form onSubmit={create} className="mb-8 rounded-2xl border border-coffee-200 bg-cream p-4 sm:p-5">
          <label htmlFor="class-title" className="block font-display text-lg font-bold text-ink">New class</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              id="class-title"
              value={title}
              maxLength={80}
              onChange={event => setTitle(event.target.value)}
              placeholder="CYB 100L Tuesday tutorial"
              className="min-w-0 flex-1 rounded-lg border border-coffee-200 bg-paper px-3 py-2 text-ink"
            />
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Open class
            </button>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-rust">{error}</p>}
        </form>
      )}

      {state.status === 'loading' && <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></div>}
      {state.status === 'error' && <p className="text-coffee-700">Could not load your classes. Reload the page.</p>}
      {state.status === 'ready' && state.classes.length === 0 && (
        <p className="text-sm text-coffee-600">You have no classes yet.</p>
      )}
      {state.classes.length > 0 && (
        <ul className="divide-y divide-coffee-200 overflow-hidden rounded-2xl border border-coffee-200 bg-cream">
          {state.classes.map(klass => (
            <li key={klass.id}>
              <Link to={`/classroom/teach/${klass.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-coffee-50">
                <span className="flex-1 font-medium text-ink">{klass.title}</span>
                <span className="font-mono text-sm tracking-widest text-coffee-700">{klass.join_code}</span>
                <span className="text-xs text-coffee-600">{klass.members} students · {klass.tasks} tasks</span>
                {klass.closed_at && <span className="rounded bg-coffee-100 px-2 py-0.5 text-xs text-coffee-700">Closed</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ClassBoard({ classId }) {
  const navigate = useNavigate();
  const [board, setBoard] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error | stale
  const [updatedAt, setUpdatedAt] = useState(null);
  const [notice, setNotice] = useState(null);

  const fetchBoard = useCallback(() => supabase.rpc('tutor_class_board', { p_class: classId }), [classId]);
  const applyBoard = useCallback(({ data, error }) => {
    if (error) {
      // Keep showing the last good board on a dropped connection.
      setStatus(prev => (prev === 'loading' ? 'error' : 'stale'));
      return;
    }
    setBoard(data);
    setStatus('ready');
    setUpdatedAt(Date.now());
  }, []);
  const load = useCallback(async () => applyBoard(await fetchBoard()), [fetchBoard, applyBoard]);

  // Poll while the tab is visible; refresh at once when it comes back.
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const result = await fetchBoard();
      if (active) applyBoard(result);
    };
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, BOARD_POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchBoard, applyBoard]);

  const act = async (fn, args, done) => {
    const { error } = await supabase.rpc(fn, args);
    if (error) {
      setNotice({ tone: 'error', text: classErrorMessage(error) });
      return false;
    }
    if (done) setNotice({ tone: 'ok', text: done });
    await load();
    return true;
  };

  if (status === 'loading') return <Centered><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></Centered>;
  if (status === 'error' || !board?.class) {
    return <Centered>Could not open this class. It may have been deleted, or it is not yours.</Centered>;
  }

  const klass = board.class;
  const tasks = board.tasks ?? [];
  const members = board.members ?? [];
  const cells = indexCells(board.cells);
  const solved = solvedCounts(board.cells);
  const stuck = members.filter(member => member.stuck);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/classroom/teach" className="mb-4 inline-flex items-center gap-1 text-sm text-coffee-700 hover:text-ink">
        <ArrowLeft size={15} /> All classes
      </Link>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-heading text-3xl text-ink sm:text-4xl">{klass.title}</h1>
          <p className="mt-1 text-sm text-coffee-700">
            {klass.closed_at ? 'Closed: students cannot join, and their work is no longer reported.' : 'Open: students can join with the code.'}
          </p>
        </div>
        <div className="rounded-xl border-2 border-ink bg-paper px-4 py-2 text-center">
          <p className="font-mono text-[11px] uppercase tracking-wider text-coffee-600">Join code</p>
          <p className="font-mono text-3xl font-bold tracking-[0.3em] text-ink">{klass.join_code}</p>
        </div>
      </header>

      {notice && (
        <p role="status" className={`mb-4 text-sm ${notice.tone === 'error' ? 'text-rust' : 'text-moss'}`}>{notice.text}</p>
      )}

      {stuck.length > 0 && (
        <section aria-label="Students who need help" className="mb-6 rounded-xl border-2 border-ember/50 bg-ember/5 p-4">
          <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-bold text-ink">
            <HandHelping size={18} className="text-ember" /> {stuck.length} {stuck.length === 1 ? 'student needs' : 'students need'} help
          </h2>
          <ul className="space-y-1 text-sm text-ink">
            {stuck.map(member => (
              <li key={member.student_id}>
                <span className="font-semibold">{member.name}</span>
                {' · '}{classTaskTitle(member.stuck.module_id)}
                {member.stuck.step_key ? ` · stuck on ${stepLabel(member.stuck.step_key)}` : ''}
                <span className="text-coffee-600"> · {timeAgo(member.stuck.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Class board" className="mb-8">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-ink">
            <Users size={18} /> {members.length} {members.length === 1 ? 'student' : 'students'}
          </h2>
          <p className="text-xs text-coffee-600" aria-live="polite">
            {status === 'stale' ? 'Connection lost, retrying… ' : ''}
            Updates every {BOARD_POLL_MS / 1000} seconds{updatedAt ? ` · last ${new Date(updatedAt).toLocaleTimeString()}` : ''}
          </p>
        </div>
        {tasks.length === 0 ? (
          <p className="rounded-xl border border-coffee-200 bg-cream px-4 py-6 text-sm text-coffee-700">Choose today's rooms below to start the board.</p>
        ) : members.length === 0 ? (
          <p className="rounded-xl border border-coffee-200 bg-cream px-4 py-6 text-sm text-coffee-700">
            No one has joined yet. Students go to Classroom (under More) and enter <span className="font-mono font-bold">{klass.join_code}</span>.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-coffee-200 bg-cream">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-coffee-200">
                  <th scope="col" className="sticky left-0 bg-cream px-3 py-2 font-semibold text-ink">Student</th>
                  {tasks.map(id => (
                    <th key={id} scope="col" className="px-3 py-2 font-medium text-coffee-700">
                      <span className="block whitespace-nowrap">{classTaskById.get(id)?.short ?? id}</span>
                      <span className="block text-[11px] font-normal text-coffee-600">{solved[id] ?? 0}/{members.length} solved</span>
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 font-medium text-coffee-700">Last active</th>
                  <th scope="col" className="px-3 py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-coffee-200">
                {members.map(member => (
                  <tr key={member.student_id}>
                    <th scope="row" className="sticky left-0 bg-cream px-3 py-2 font-medium text-ink">
                      <span className="block whitespace-nowrap">{member.name}{member.stuck ? ' ✋' : ''}</span>
                      {member.reg_number && <span className="block font-mono text-[11px] font-normal text-coffee-600">{member.reg_number}</span>}
                    </th>
                    {tasks.map(id => {
                      const task = classTaskById.get(id);
                      const cell = cellState(cells.get(`${member.student_id}#${id}`), task?.steps, task?.kind);
                      return (
                        <td key={id} className="px-2 py-2">
                          <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-xs ${CELL_TONE[cell.status]}`}>{cell.label}</span>
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-coffee-600">{timeAgo(member.last_at)}</td>
                    <td className="px-3 py-2">
                      <ConfirmButton
                        label="Remove"
                        confirmLabel="Remove and delete their class work"
                        onConfirm={() => act('tutor_remove_class_member', { p_class: classId, p_student: member.student_id }, `${member.name} was removed.`)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-sm text-coffee-700">
          “Opened” means the student is in the room but has not finished a step yet. A cell moves on when they read a
          step to the end, tick it, finish the quiz, try the flag or solve a Linux mission. Work done before they
          joined this class is not shown.
        </p>
        <p className="mt-2 text-xs text-coffee-600">
          Flags and lab answers are checked by the site; one marked “not checked” is only what the student's
          browser reported. Steps and quiz scores are always self-reported. Use this board to help students
          during class, not to grade them.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <TaskPicker
          key={tasks.join(',')}
          initial={tasks}
          onSave={(list) => act('tutor_set_class_tasks', { p_class: classId, p_modules: list }, 'Tasks saved.')}
        />
        <div className="space-y-6">
          <MessageForm
            members={members}
            onSend={(student, body) => act('tutor_send_class_message', { p_class: classId, p_student: student, p_body: body }, 'Sent.')}
            messages={board.messages ?? []}
          />
          <section className="rounded-2xl border border-coffee-200 bg-cream p-4">
            <h2 className="mb-3 font-display text-lg font-bold text-ink">Class</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-ghost text-sm"
                onClick={() => act('tutor_set_class_closed', { p_class: classId, p_closed: !klass.closed_at },
                  klass.closed_at ? 'Class reopened.' : 'Class closed.')}
              >
                {klass.closed_at ? <><Unlock size={15} /> Reopen class</> : <><Lock size={15} /> Close class</>}
              </button>
              <ConfirmButton
                label={<><Trash2 size={15} /> Delete class</>}
                confirmLabel="Delete the class and all its records"
                onConfirm={async () => {
                  if (await act('tutor_delete_class', { p_class: classId })) navigate('/classroom/teach');
                }}
              />
            </div>
            <p className="mt-2 text-xs text-coffee-600">
              Close the class when the tutorial ends: students stop reporting. Deleting removes every record of it.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function ConfirmButton({ label, confirmLabel, onConfirm }) {
  const [armed, setArmed] = useState(false);
  if (!armed) {
    return <button type="button" onClick={() => setArmed(true)} className="btn-ghost text-xs">{label}</button>;
  }
  return (
    <span className="inline-flex flex-wrap gap-1">
      <button type="button" onClick={() => { setArmed(false); onConfirm(); }} className="btn-ghost text-xs text-rust">{confirmLabel}</button>
      <button type="button" onClick={() => setArmed(false)} className="btn-ghost text-xs">Cancel</button>
    </span>
  );
}

function TaskPicker({ initial, onSave }) {
  const [chosen, setChosen] = useState(() => new Set(initial));
  const [busy, setBusy] = useState(false);
  const ordered = useMemo(() => CLASS_TASKS.filter(task => chosen.has(task.id)).map(task => task.id), [chosen]);
  const changed = ordered.join(',') !== initial.join(',');

  const toggle = (id) => setChosen(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  return (
    <section className="rounded-2xl border border-coffee-200 bg-cream p-4">
      <h2 className="font-display text-lg font-bold text-ink">Today's tasks</h2>
      <p className="mb-3 text-sm text-coffee-700">Security rooms in path order, and the Linux Lab. Students see them under Classroom.</p>
      <fieldset>
        <legend className="sr-only">Tasks to set</legend>
        <ul className="grid gap-1 sm:grid-cols-2">
          {CLASS_TASKS.map(task => (
            <li key={task.id}>
              <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm text-ink hover:bg-coffee-50">
                <input type="checkbox" checked={chosen.has(task.id)} onChange={() => toggle(task.id)} className="mt-0.5" />
                <span><span className="font-mono text-xs text-coffee-600">{task.pickerTag}</span> {task.pickerLabel}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <button
        type="button"
        disabled={!changed || busy}
        onClick={async () => { setBusy(true); await onSave(ordered); setBusy(false); }}
        className="btn-primary mt-3 text-sm"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : null} Save tasks ({ordered.length})
      </button>
    </section>
  );
}

function MessageForm({ members, onSend, messages }) {
  const [to, setTo] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const nameOf = (id) => members.find(member => member.student_id === id)?.name ?? 'a student';

  const submit = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    const ok = await onSend(to || null, body.trim());
    setBusy(false);
    if (ok) setBody('');
  };

  return (
    <section className="rounded-2xl border border-coffee-200 bg-cream p-4">
      <h2 className="mb-2 font-display text-lg font-bold text-ink">Send a note</h2>
      <form onSubmit={submit} className="space-y-2">
        <div>
          <label htmlFor="note-to" className="block text-xs font-medium text-coffee-700">To</label>
          <select id="note-to" value={to} onChange={event => setTo(event.target.value)}
            className="mt-1 w-full rounded-lg border border-coffee-200 bg-paper px-2 py-1.5 text-sm text-ink">
            <option value="">The whole class</option>
            {members.map(member => <option key={member.student_id} value={member.student_id}>{member.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="note-body" className="block text-xs font-medium text-coffee-700">Note (shown at the top of their room)</label>
          <textarea id="note-body" value={body} maxLength={500} rows={3} onChange={event => setBody(event.target.value)}
            className="mt-1 w-full rounded-lg border border-coffee-200 bg-paper px-3 py-2 text-sm text-ink" />
        </div>
        <button type="submit" disabled={busy || !body.trim()} className="btn-primary text-sm">
          <Send size={15} /> Send
        </button>
      </form>
      {messages.length > 0 && (
        <ul className="mt-4 space-y-1 border-t border-coffee-200 pt-3 text-xs text-coffee-700">
          {messages.slice(0, 5).map(msg => (
            <li key={msg.id}>
              <span className="font-semibold">{msg.student_id ? `To ${nameOf(msg.student_id)}` : 'To the class'}</span>
              {' · '}{timeAgo(msg.created_at)}: {msg.body}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
