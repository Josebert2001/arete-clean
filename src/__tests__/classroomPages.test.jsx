import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClassroomTeach from '../pages/ClassroomTeach';
import Classroom from '../pages/Classroom';
import ClassBanner from '../components/ClassBanner';
import { resetClassroomCache, useClassReporter } from '../components/useClassroom';
import { supabase } from '../lib/supabase';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ lecturer: {}, calls: [], replies: {} }));

vi.mock('../components/useLecturer', () => ({ useLecturer: () => mocks.lecturer }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'student-1' }, authLoading: false }) }));
vi.mock('../components/useProgress', () => ({ useProgress: () => ({ isComplete: (id) => id === 'sec-intro' }) }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name, args) => {
      mocks.calls.push({ name, args });
      return mocks.replies[name] ?? { data: null, error: null };
    },
  },
}));

const BOARD = {
  class: { id: 'class-1', title: 'CYB 100L tutorial', join_code: 'K7QP3M', created_at: '2026-12-16T08:00:00Z', closed_at: null },
  tasks: ['sec-intro', 'sec-encoding'],
  members: [
    { student_id: 's-ada', name: 'Ada', reg_number: '22/CYB/001', joined_at: '2026-12-16T08:01:00Z', last_at: null,
      stuck: { module_id: 'sec-encoding', step_key: 'flag', at: '2026-12-16T08:20:00Z' } },
    { student_id: 's-bayo', name: 'Bayo', reg_number: null, joined_at: '2026-12-16T08:02:00Z', last_at: null, stuck: null },
  ],
  cells: [
    { student_id: 's-ada', module_id: 'sec-intro', opened: true, steps: 7, solved: true, flag_wrong: 0 },
    { student_id: 's-ada', module_id: 'sec-encoding', opened: true, steps: 2, flag_wrong: 3, solved: false },
  ],
  messages: [],
};

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.replies = {};
  mocks.lecturer = { status: 'ready', isLecturer: true, canRunClasses: true };
  resetClassroomCache();
});

describe('tutor board', () => {
  const showBoard = () => render(
    <MemoryRouter initialEntries={['/classroom/teach/class-1']}>
      <Routes><Route path="/classroom/teach/:classId" element={<ClassroomTeach />} /></Routes>
    </MemoryRouter>,
  );

  it('shows the code, who needs help, and each student per room', async () => {
    mocks.replies.tutor_class_board = { data: BOARD, error: null };
    showBoard();
    expect(await screen.findByText('K7QP3M')).toBeInTheDocument();
    const help = screen.getByRole('region', { name: 'Students who need help' });
    expect(within(help).getByText(/stuck on the flag/)).toBeInTheDocument();
    const board = screen.getByRole('table');
    expect(within(board).getByText('Solved')).toBeInTheDocument();
    expect(within(board).getByText('Flag: 3 wrong tries')).toBeInTheDocument();
    expect(within(board).getAllByText('Not started')).toHaveLength(2);
    expect(within(board).getByText('1/2 solved')).toBeInTheDocument();
  });

  it('saves the chosen rooms in path order', async () => {
    mocks.replies.tutor_class_board = { data: { ...BOARD, tasks: [] }, error: null };
    showBoard();
    await screen.findByText('K7QP3M');
    fireEvent.click(screen.getByLabelText(/Encoding Is Not Encryption/));
    fireEvent.click(screen.getByLabelText(/The Security Mindset/));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Save tasks \(2\)/ })); });
    const save = mocks.calls.find(call => call.name === 'tutor_set_class_tasks');
    expect(save.args).toEqual({ p_class: 'class-1', p_modules: ['sec-intro', 'sec-encoding'] });
  });

  it('can set the Linux Lab, after the rooms, and shows its missions on the board', async () => {
    mocks.replies.tutor_class_board = { data: { ...BOARD, tasks: [] }, error: null };
    showBoard();
    await screen.findByText('K7QP3M');
    fireEvent.click(screen.getByLabelText(/Linux Lab: 25 missions/));
    fireEvent.click(screen.getByLabelText(/The Security Mindset/));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Save tasks \(2\)/ })); });
    const save = mocks.calls.find(call => call.name === 'tutor_set_class_tasks');
    expect(save.args.p_modules).toEqual(['sec-intro', 'linux-lab']);
  });

  it('shows Linux Lab progress in missions', async () => {
    mocks.replies.tutor_class_board = { data: { ...BOARD, tasks: ['linux-lab'],
      members: [{ ...BOARD.members[0], stuck: { module_id: 'linux-lab', step_key: 'permissions', at: '2026-12-16T08:20:00Z' } }],
      cells: [{ student_id: 's-ada', module_id: 'linux-lab', opened: true, steps: 3, flag_wrong: 2, solved: false }] }, error: null };
    showBoard();
    const board = await screen.findByRole('table');
    expect(within(board).getByText('Linux Lab')).toBeInTheDocument();
    expect(within(board).getByText('3/25 missions · 2 wrong answers')).toBeInTheDocument();
    const help = screen.getByRole('region', { name: 'Students who need help' });
    expect(within(help).getByText(/Linux Lab: 25 missions · stuck on the "Permissions" mission/)).toBeInTheDocument();
  });

  it('is closed to students', () => {
    mocks.lecturer = { status: 'ready', isLecturer: false, canRunClasses: false };
    showBoard();
    expect(screen.getByText(/for lecturers, admins and tutors an admin has approved/)).toBeInTheDocument();
    expect(mocks.calls).toHaveLength(0);
  });

  it('opens for a class tutor an admin approved, who is not staff', async () => {
    mocks.lecturer = { status: 'ready', isLecturer: false, isClassTutor: true, canRunClasses: true };
    mocks.replies.tutor_class_board = { data: BOARD, error: null };
    showBoard();
    expect(await screen.findByText('K7QP3M')).toBeInTheDocument();
  });
});

describe('student classroom', () => {
  const show = () => render(<MemoryRouter><Classroom /></MemoryRouter>);

  it('says what the tutor sees before joining, and lists tasks', async () => {
    mocks.lecturer = { status: 'ready', isLecturer: false, canRunClasses: false };
    mocks.replies.student_my_classes = { data: [{ id: 'class-1', title: 'CYB 100L tutorial', tutor: 'Mr Okon',
      tasks: ['sec-intro'], messages: [{ id: 'm1', body: 'Start with room 1', to_me: false }], stuck: null }], error: null };
    show();
    expect(screen.getByText(/not what the wrong ones were/)).toBeInTheDocument();
    expect(await screen.findByText('Room 1: The Security Mindset')).toBeInTheDocument();
    expect(screen.getByText('Start with room 1')).toBeInTheDocument();
  });

  it('links a Linux Lab task to the lab and says keystrokes are never sent', async () => {
    mocks.lecturer = { status: 'ready', isLecturer: false, canRunClasses: false };
    mocks.replies.student_my_classes = { data: [{ id: 'class-1', title: 'CYB 100L tutorial', tutor: 'Mr Okon',
      tasks: ['linux-lab'], messages: [], stuck: null }], error: null };
    show();
    expect(screen.getByText(/Never what you type into the Linux machine/)).toBeInTheDocument();
    const link = await screen.findByRole('link', { name: /Linux Lab: 25 missions/ });
    expect(link).toHaveAttribute('href', '/lab/linux');
  });

  it('rejects a malformed code without calling the database', async () => {
    mocks.lecturer = { status: 'ready', isLecturer: false, canRunClasses: false };
    mocks.replies.student_my_classes = { data: [], error: null };
    show();
    fireEvent.change(screen.getByLabelText('Join a class'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));
    expect(await screen.findByText(/6 letters and numbers/)).toBeInTheDocument();
    expect(mocks.calls.some(call => call.name === 'student_join_class')).toBe(false);
  });

  it('reports a wrong code the database answered without an error', async () => {
    mocks.lecturer = { status: 'ready', isLecturer: false, canRunClasses: false };
    mocks.replies.student_my_classes = { data: [], error: null };
    mocks.replies.student_join_class = { data: { error: 'not_found' }, error: null };
    show();
    fireEvent.change(screen.getByLabelText('Join a class'), { target: { value: 'ZZZZZZ' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Join' })); });
    expect(await screen.findByText(/No open class has that code/)).toBeInTheDocument();
  });

  it('says so when the database has no classroom yet', async () => {
    mocks.lecturer = { status: 'ready', isLecturer: false, canRunClasses: false };
    mocks.replies.student_my_classes = { data: null, error: { code: 'PGRST202' } };
    show();
    expect(await screen.findByText(/not set up on this site yet/)).toBeInTheDocument();
  });
});

describe('class banner', () => {
  it('sends the chosen step when a student is stuck', async () => {
    const onStuck = vi.fn(async () => {});
    render(
      <MemoryRouter>
        <ClassBanner
          klass={{ id: 'class-1', title: 'CYB 100L tutorial', tutor: 'Mr Okon', messages: [] }}
          steps={[{ key: 'brief', title: 'What you are here to do' }, { key: 'flag', title: 'Capture the flag' }]}
          stuck={null}
          onStuck={onStuck}
          reportFailed={false}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Mr Okon can see your steps/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Stuck\? Tell your tutor where/), { target: { value: 'flag' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /I'm stuck/ })); });
    await waitFor(() => expect(onStuck).toHaveBeenCalledWith(true, 'flag'));
  });
});

describe('class reporter', () => {
  afterEach(() => vi.restoreAllMocks());
  const inClass = async () => {
    mocks.replies.student_my_classes = { data: [{ id: 'class-1', title: 'T', tutor: 'Mr Okon', tasks: ['sec-intro'], messages: [], stuck: null }], error: null };
    mocks.replies.student_report_class_event = { data: 1, error: null };
    const { result } = renderHook(() => useClassReporter('sec-intro'));
    await waitFor(() => expect(result.current.klass).not.toBeNull());
    return result;
  };
  const solvedReports = (spy) => spy.mock.calls.filter(([name, args]) => name === 'student_report_class_event' && args.p_kind === 'flag_solved');

  it('has the database check a right flag, and claims nothing extra', async () => {
    const spy = vi.spyOn(supabase, 'rpc');
    mocks.replies.student_submit_class_answer = { data: 'recorded', error: null };
    const result = await inClass();
    await act(async () => { expect(await result.current.submitAnswer('flag', 'ARETE{x}', 'flag_solved')).toBe(true); });
    expect(spy).toHaveBeenCalledWith('student_submit_class_answer', { p_module: 'sec-intro', p_step: 'flag', p_answer: 'ARETE{x}' });
    expect(solvedReports(spy)).toHaveLength(0);
  });

  it.each([
    ['the migration is not applied', { data: null, error: { code: 'PGRST202' } }],
    ['the database holds no answer for the room', { data: 'unknown', error: null }],
  ])('reports an unchecked solve when %s', async (_why, reply) => {
    const spy = vi.spyOn(supabase, 'rpc');
    mocks.replies.student_submit_class_answer = reply;
    const result = await inClass();
    await act(async () => { await result.current.submitAnswer('flag', 'ARETE{x}', 'flag_solved'); });
    expect(solvedReports(spy)).toHaveLength(1);
    expect(JSON.stringify(solvedReports(spy))).not.toContain('ARETE{x}');
  });

  it('says so when the answer could not be delivered', async () => {
    mocks.replies.student_submit_class_answer = { data: null, error: { code: '', message: 'network' } };
    const result = await inClass();
    await act(async () => { await result.current.submitAnswer('flag', 'ARETE{x}', 'flag_solved'); });
    expect(result.current.reportFailed).toBe(true);
  });

  it('does not claim the tutor knows when the class dropped the event', async () => {
    mocks.replies.student_my_classes = { data: [{ id: 'class-1', title: 'T', tutor: 'Mr Okon', tasks: ['sec-intro'], messages: [], stuck: null }], error: null };
    mocks.replies.student_report_class_event = { data: 0, error: null };
    const { result } = renderHook(() => useClassReporter('sec-intro'));
    await waitFor(() => expect(result.current.klass).not.toBeNull());
    await act(async () => { await result.current.setStuck(true, 'flag'); });
    expect(result.current.stuck).toBeNull();
    expect(result.current.reportFailed).toBe(true);
  });

  it('shows stuck once the event reached the class', async () => {
    mocks.replies.student_my_classes = { data: [{ id: 'class-1', title: 'T', tutor: 'Mr Okon', tasks: ['sec-intro'], messages: [], stuck: null }], error: null };
    mocks.replies.student_report_class_event = { data: 1, error: null };
    const { result } = renderHook(() => useClassReporter('sec-intro'));
    await waitFor(() => expect(result.current.klass).not.toBeNull());
    await act(async () => { await result.current.setStuck(true, 'flag'); });
    expect(result.current.stuck).toEqual({ module_id: 'sec-intro', step_key: 'flag' });
    expect(result.current.reportFailed).toBe(false);
  });
});
