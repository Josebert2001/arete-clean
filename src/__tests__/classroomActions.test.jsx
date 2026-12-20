import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClassroomTeach from '../pages/ClassroomTeach';
import Classroom from '../pages/Classroom';
import { resetClassroomCache } from '../components/useClassroom';
import { BOARD_POLL_MS } from '../utils/classroom';

// Every button on the tutor's and the student's class pages: what it sends to
// the database, and what the page says back. classroomPages.test.jsx covers
// what the pages show; this file covers what they do.

const mocks = vi.hoisted(() => ({ lecturer: {}, calls: [], replies: {} }));

vi.mock('../components/useLecturer', () => ({ useLecturer: () => mocks.lecturer }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'student-1' }, authLoading: false }) }));
vi.mock('../components/useProgress', () => ({ useProgress: () => ({ isComplete: () => false }) }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name, args) => {
      mocks.calls.push({ name, args });
      const reply = mocks.replies[name];
      return typeof reply === 'function' ? reply(args) : (reply ?? { data: null, error: null });
    },
  },
}));

const BOARD = {
  class: { id: 'class-1', title: 'CYB 100L tutorial', join_code: 'K7QP3M', created_at: '2026-12-16T08:00:00Z', closed_at: null },
  tasks: ['sec-intro'],
  members: [
    { student_id: 's-ada', name: 'Ada', reg_number: null, joined_at: '2026-12-16T08:01:00Z', last_at: null, stuck: null },
  ],
  cells: [],
  messages: [],
};

const callsTo = (name) => mocks.calls.filter((call) => call.name === name);

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.replies = {};
  mocks.lecturer = { status: 'ready', isLecturer: true, canRunClasses: true };
  resetClassroomCache();
});

describe('tutor: class list', () => {
  const showList = () => render(
    <MemoryRouter initialEntries={['/classroom/teach']}>
      <Routes>
        <Route path="/classroom/teach" element={<ClassroomTeach />} />
        <Route path="/classroom/teach/:classId" element={<p>Board for this class</p>} />
      </Routes>
    </MemoryRouter>,
  );

  it('lists the tutor\'s classes with their code, size and closed state', async () => {
    mocks.replies.tutor_my_classes = { data: [
      { id: 'c1', title: 'Tuesday tutorial', join_code: 'K7QP3M', members: 12, tasks: 3, closed_at: null },
      { id: 'c2', title: 'Old class', join_code: 'ABCD23', members: 4, tasks: 1, closed_at: '2026-12-01T00:00:00Z' },
    ], error: null };
    showList();
    const first = (await screen.findByText('Tuesday tutorial')).closest('a');
    expect(first).toHaveAttribute('href', '/classroom/teach/c1');
    expect(within(first).getByText('K7QP3M')).toBeInTheDocument();
    expect(within(first).getByText('12 students · 3 tasks')).toBeInTheDocument();
    expect(within(screen.getByText('Old class').closest('a')).getByText('Closed')).toBeInTheDocument();
  });

  it('refuses a name under 3 characters without calling the database', async () => {
    mocks.replies.tutor_my_classes = { data: [], error: null };
    showList();
    await screen.findByText('You have no classes yet.');
    fireEvent.change(screen.getByLabelText('New class'), { target: { value: 'ab' } });
    fireEvent.click(screen.getByRole('button', { name: /Open class/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 3 characters/);
    expect(callsTo('tutor_create_class')).toHaveLength(0);
  });

  it('opens a class with the trimmed name and goes to its board', async () => {
    mocks.replies.tutor_my_classes = { data: [], error: null };
    mocks.replies.tutor_create_class = { data: { id: 'new-class' }, error: null };
    showList();
    await screen.findByText('You have no classes yet.');
    fireEvent.change(screen.getByLabelText('New class'), { target: { value: '  Friday lab  ' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Open class/ })); });
    expect(callsTo('tutor_create_class')[0].args).toEqual({ p_title: 'Friday lab' });
    expect(await screen.findByText('Board for this class')).toBeInTheDocument();
  });

  it('explains a refusal from the database', async () => {
    mocks.replies.tutor_my_classes = { data: [], error: null };
    mocks.replies.tutor_create_class = { data: null, error: { code: '42501', message: 'not allowed' } };
    showList();
    await screen.findByText('You have no classes yet.');
    fireEvent.change(screen.getByLabelText('New class'), { target: { value: 'Friday lab' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Open class/ })); });
    expect(screen.getByRole('alert')).not.toBeEmptyDOMElement();
  });

  it('names the missing migration instead of offering a form', async () => {
    mocks.replies.tutor_my_classes = { data: null, error: { code: 'PGRST202', message: 'missing' } };
    showList();
    expect(await screen.findByText('20261216000000_tutorial_classes.sql')).toBeInTheDocument();
    expect(screen.queryByLabelText('New class')).not.toBeInTheDocument();
  });
});

describe('tutor: board actions', () => {
  const showBoard = () => render(
    <MemoryRouter initialEntries={['/classroom/teach/class-1']}>
      <Routes>
        <Route path="/classroom/teach" element={<p>Class list</p>} />
        <Route path="/classroom/teach/:classId" element={<ClassroomTeach />} />
      </Routes>
    </MemoryRouter>,
  );

  beforeEach(() => { mocks.replies.tutor_class_board = { data: BOARD, error: null }; });

  it('sends a note to the whole class, then to one student, trimmed', async () => {
    showBoard();
    await screen.findByText('K7QP3M');
    const body = screen.getByLabelText(/^Note/);
    fireEvent.change(body, { target: { value: '  Start with room 1  ' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Send$/ })); });
    expect(callsTo('tutor_send_class_message')[0].args).toEqual({ p_class: 'class-1', p_student: null, p_body: 'Start with room 1' });
    expect(body).toHaveValue('');

    fireEvent.change(screen.getByLabelText('To'), { target: { value: 's-ada' } });
    fireEvent.change(body, { target: { value: 'Check your flag spelling' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Send$/ })); });
    expect(callsTo('tutor_send_class_message')[1].args.p_student).toBe('s-ada');
  });

  it('will not send an empty note', async () => {
    showBoard();
    await screen.findByText('K7QP3M');
    expect(screen.getByRole('button', { name: /^Send$/ })).toBeDisabled();
  });

  it('closes an open class, and reopens a closed one', async () => {
    showBoard();
    await screen.findByText('K7QP3M');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Close class/ })); });
    expect(callsTo('tutor_set_class_closed')[0].args).toEqual({ p_class: 'class-1', p_closed: true });
    expect(screen.getByText('Class closed.')).toBeInTheDocument();
  });

  it('offers Reopen on a closed class', async () => {
    mocks.replies.tutor_class_board = { data: { ...BOARD, class: { ...BOARD.class, closed_at: '2026-12-16T10:00:00Z' } }, error: null };
    showBoard();
    await screen.findByText(/Closed: students cannot join/);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Reopen class/ })); });
    expect(callsTo('tutor_set_class_closed')[0].args.p_closed).toBe(false);
  });

  it('asks before deleting, then returns to the class list', async () => {
    showBoard();
    await screen.findByText('K7QP3M');
    fireEvent.click(screen.getByRole('button', { name: /Delete class/ }));
    expect(callsTo('tutor_delete_class')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: /Delete class/ }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Delete the class and all its records' })); });
    expect(callsTo('tutor_delete_class')[0].args).toEqual({ p_class: 'class-1' });
    expect(await screen.findByText('Class list')).toBeInTheDocument();
  });

  it('asks before removing a student, then removes them', async () => {
    showBoard();
    await screen.findByText('K7QP3M');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Remove and delete their class work' })); });
    expect(callsTo('tutor_remove_class_member')[0].args).toEqual({ p_class: 'class-1', p_student: 's-ada' });
    expect(screen.getByText('Ada was removed.')).toBeInTheDocument();
  });

  it('shows a database refusal instead of a success message', async () => {
    mocks.replies.tutor_set_class_closed = { data: null, error: { code: '42501', message: 'not your class' } };
    showBoard();
    await screen.findByText('K7QP3M');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Close class/ })); });
    expect(screen.queryByText('Class closed.')).not.toBeInTheDocument();
  });

  it('says so when the class cannot be opened (deleted, or someone else\'s)', async () => {
    mocks.replies.tutor_class_board = { data: null, error: { code: '42501', message: 'no' } };
    showBoard();
    expect(await screen.findByText(/Could not open this class/)).toBeInTheDocument();
  });
});

describe('tutor: board refresh', () => {
  let visibility = 'visible';
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    mocks.replies.tutor_class_board = { data: BOARD, error: null };
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  const showBoard = () => render(
    <MemoryRouter initialEntries={['/classroom/teach/class-1']}>
      <Routes><Route path="/classroom/teach/:classId" element={<ClassroomTeach />} /></Routes>
    </MemoryRouter>,
  );

  it(`asks again every ${BOARD_POLL_MS / 1000} s while the tab is visible, and not while it is hidden`, async () => {
    showBoard();
    await screen.findByText('K7QP3M');
    const first = callsTo('tutor_class_board').length;
    await act(async () => { vi.advanceTimersByTime(BOARD_POLL_MS); });
    expect(callsTo('tutor_class_board').length).toBe(first + 1);

    visibility = 'hidden';
    await act(async () => { vi.advanceTimersByTime(BOARD_POLL_MS * 3); });
    expect(callsTo('tutor_class_board').length).toBe(first + 1);

    visibility = 'visible';
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(callsTo('tutor_class_board').length).toBe(first + 2);
  });

  it('keeps the last good board when a refresh fails', async () => {
    showBoard();
    await screen.findByText('K7QP3M');
    mocks.replies.tutor_class_board = { data: null, error: { message: 'offline' } };
    await act(async () => { vi.advanceTimersByTime(BOARD_POLL_MS); });
    expect(screen.getByText('K7QP3M')).toBeInTheDocument();
    expect(screen.queryByText(/Could not open this class/)).not.toBeInTheDocument();
  });
});

describe('student: join and leave', () => {
  const show = () => render(<MemoryRouter><Classroom /></MemoryRouter>);

  beforeEach(() => { mocks.lecturer = { status: 'ready', isLecturer: false, canRunClasses: false }; });

  it('tidies a typed code before sending it, then lists the class it joined', async () => {
    let joined = false;
    mocks.replies.student_my_classes = () => ({ data: joined
      ? [{ id: 'class-1', title: 'CYB 100L tutorial', tutor: 'Mr Okon', tasks: [], messages: [], stuck: null }]
      : [], error: null });
    mocks.replies.student_join_class = () => { joined = true; return { data: { id: 'class-1', title: 'CYB 100L tutorial' }, error: null }; };
    show();
    await screen.findByLabelText('Join a class');
    fireEvent.change(screen.getByLabelText('Join a class'), { target: { value: 'k7q p3m' } });
    await act(async () => { fireEvent.submit(screen.getByLabelText('Join a class').closest('form')); });
    expect(callsTo('student_join_class')[0].args).toEqual({ p_code: 'K7QP3M' });
    expect(screen.getByText('You joined CYB 100L tutorial.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'CYB 100L tutorial' })).toBeInTheDocument();
  });

  it('asks the student to wait when joins are rate limited', async () => {
    mocks.replies.student_my_classes = { data: [], error: null };
    mocks.replies.student_join_class = { data: null, error: { code: '54000', message: 'limit' } };
    show();
    await screen.findByLabelText('Join a class');
    fireEvent.change(screen.getByLabelText('Join a class'), { target: { value: 'K7QP3M' } });
    await act(async () => { fireEvent.submit(screen.getByLabelText('Join a class').closest('form')); });
    expect(screen.getByText(/Wait a few minutes/)).toBeInTheDocument();
  });

  it('leaves a class and says its work there was deleted', async () => {
    let member = true;
    mocks.replies.student_my_classes = () => ({ data: member
      ? [{ id: 'class-1', title: 'CYB 100L tutorial', tutor: 'Mr Okon', tasks: [], messages: [], stuck: null }]
      : [], error: null });
    mocks.replies.student_leave_class = () => { member = false; return { data: null, error: null }; };
    show();
    await screen.findByRole('heading', { name: 'CYB 100L tutorial' });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Leave/ })); });
    expect(callsTo('student_leave_class')[0].args).toEqual({ p_class: 'class-1' });
    expect(screen.getByText(/You left CYB 100L tutorial. Your work in it was deleted/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'CYB 100L tutorial' })).not.toBeInTheDocument());
  });
});
