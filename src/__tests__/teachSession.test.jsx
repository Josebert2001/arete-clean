import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TeachSession from '../pages/TeachSession';

const mocks = vi.hoisted(() => ({
  state: { session: null, rpcCalls: [], students: [], inserts: 0, records: [], seen: null },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'lec' }, authLoading: false }),
}));

const offering = { id: 'o1', course_code: 'CYB 224', level: '200L', academic_session: '2026/2027' };
vi.mock('../components/useLecturer', () => ({
  useLecturer: () => ({ status: 'ready', role: 'lecturer', isLecturer: true, offerings: [offering] }),
}));

// class_sessions rehydrate → maybeSingle(); attendance_records → awaited list.
function query() {
  const q = {
    insert: () => { mocks.state.inserts += 1; return q; },
    select: () => q, eq: () => q, gt: () => q, order: () => q,
    maybeSingle: async () => ({ data: mocks.state.session, error: null }),
    then: (resolve) => resolve({ data: mocks.state.records, error: null }),
  };
  return q;
}

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => query(),
    rpc: async (name) => {
      mocks.state.rpcCalls.push(name);
      if (name === 'session_checkin_signals') return { data: [{ record_id: 'r1', reg_status: 'unconfirmed', seen: mocks.state.seen }], error: null };
      return { data: name === 'find_student_by_reg' ? mocks.state.students : true, error: null };
    },
  },
}));

const base = { id: 's1', offering_id: 'o1', status: 'open', checkin_code: 'K7QX' };

beforeEach(() => { Object.assign(mocks.state, { rpcCalls: [], records: [], seen: null }); });

describe('TeachSession', () => {
  it('shows the code for the projector while check-in is open', async () => {
    mocks.state.session = { ...base, closes_at: new Date(Date.now() + 3 * 60000).toISOString() };
    render(<TeachSession />);
    expect(await screen.findByText('K7QX')).toBeInTheDocument();
    expect(screen.getByText('Show this code on the projector')).toBeInTheDocument();
    expect(screen.getByText(/check-in closes in [23]:\d\d/)).toBeInTheDocument();
  });

  it('replaces the code with an ended state once the window has passed', async () => {
    mocks.state.session = { ...base, closes_at: new Date(Date.now() - 1000).toISOString() };
    render(<TeachSession />);
    expect(await screen.findByText('Check-in window has ended')).toBeInTheDocument();
    expect(screen.queryByText('K7QX')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Extend 5 minutes' })).toBeInTheDocument();
  });

  it('marks nobody when two accounts share the reg number', async () => {
    mocks.state.session = { ...base, closes_at: new Date(Date.now() + 3 * 60000).toISOString() };
    mocks.state.students = [{ id: 'a', reg_number: 'CYB/26/001' }, { id: 'b', reg_number: 'CYB/26/001' }];
    mocks.state.inserts = 0;
    render(<TeachSession />);
    const box = (await screen.findByText(/Add a student manually/)).parentElement;
    fireEvent.change(box.querySelector('input'), { target: { value: 'CYB/26/001' } });
    fireEvent.click(box.querySelector('button'));
    expect(await screen.findByText(/More than one account uses that reg number/)).toBeInTheDocument();
    expect(mocks.state.inserts).toBe(0);
  });

  it('offers the undo when a co-lecturer marks a student not here', async () => {
    const record = { id: 'r1', status: 'present', capture: 'self', full_name_snapshot: 'Ada', reg_number_snapshot: '21/CY/1' };
    mocks.state.session = { ...base, closes_at: new Date(Date.now() + 3 * 60000).toISOString() };
    mocks.state.records = [record];
    render(<TeachSession />);
    await screen.findByText('Ada');
    expect(screen.queryByRole('button', { name: 'Ada: Here' })).not.toBeInTheDocument();
    // Same number of records, one of them changed on another screen.
    mocks.state.records = [{ ...record, status: 'absent' }];
    mocks.state.seen = false;
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    expect(await screen.findByRole('button', { name: 'Ada: Here' })).toBeInTheDocument();
  });
});
