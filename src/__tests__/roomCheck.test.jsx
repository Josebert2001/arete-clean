import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { flagsFor, pickNames } from '../utils/roomCheck';
import RoomCheck from '../components/RoomCheck';
import RegNumbers from '../components/RegNumbers';

const mocks = vi.hoisted(() => ({ calls: [], replies: {} }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name, args) => {
      mocks.calls.push({ name, args });
      return mocks.replies[name] ?? { data: [{ ok: true, message: 'Done.' }], error: null };
    },
  },
}));
beforeEach(() => { mocks.calls = []; mocks.replies = {}; });

const rec = (id, over = {}) => ({ id, status: 'present', capture: 'self', full_name_snapshot: `Student ${id}`, reg_number_snapshot: `21/CY/${id}`, ...over });
const sig = (over = {}) => ({ reg_status: 'unconfirmed', reg_changed: false, shared_device: false, new_device: false, seen: null, ...over });

describe('pickNames', () => {
  const records = Array.from({ length: 20 }, (_, i) => rec(`r${i}`));

  it('calls some flagged students and always some at random', () => {
    const signals = new Map(records.map((r, i) => [r.id, sig({ shared_device: i < 10 })]));
    const ids = pickNames(records, signals);
    expect(new Set(ids).size).toBe(5);
    expect(ids.filter(id => signals.get(id).shared_device).length).toBeGreaterThanOrEqual(3);
  });

  it('skips students already called, marked by hand or absent', () => {
    const list = [rec('a'), rec('b'), rec('c', { capture: 'manual' }), rec('d', { status: 'absent' })];
    const signals = new Map(list.map(r => [r.id, sig()]));
    signals.set('a', sig({ seen: true }));
    expect(pickNames(list, signals)).toEqual(['b']);
  });

  it('has no words for an ordinary check-in', () => {
    expect(flagsFor(sig())).toEqual([]);
    expect(flagsFor(undefined)).toEqual([]);
    expect(flagsFor(sig({ reg_status: 'shared', new_device: true }))).toHaveLength(2);
  });
});

describe('RoomCheck', () => {
  const show = (over = {}) => render(
    <RoomCheck session={{ id: 's1', headcount: null }} records={[rec('a')]} signals={new Map([['a', sig()]])}
      presentCount={1} onHeadcount={vi.fn()} onChecked={vi.fn()} {...over} />,
  );

  it('says how many more checked in than were counted', () => {
    show({ session: { id: 's1', headcount: 40 }, presentCount: 43 });
    expect(screen.getByText(/3 more checked in than the 40 you counted/)).toBeInTheDocument();
  });

  it('records a called student as not here, and as here with a matching ID card', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Pick 5 names to call' }));
    fireEvent.click(screen.getByRole('button', { name: 'Student a: Not here' }));
    await waitFor(() => expect(mocks.calls).toContainEqual({ name: 'record_room_check', args: { p_record_id: 'a', p_seen: false, p_id_checked: false } }));
    const id = screen.getByRole('button', { name: 'Student a: Here, ID card matches' });
    await waitFor(() => expect(id).toBeEnabled());
    fireEvent.click(id);
    await waitFor(() => expect(mocks.calls).toContainEqual({ name: 'record_room_check', args: { p_record_id: 'a', p_seen: true, p_id_checked: true } }));
  });

  it('keeps an absent student listed so it can be undone', () => {
    show({ records: [rec('a', { status: 'absent' })], signals: new Map([['a', sig({ seen: false })]]) });
    expect(screen.getByRole('button', { name: 'Student a: Here' })).toBeInTheDocument();
  });
});

describe('RegNumbers', () => {
  const account = { id: 'u1', reg_number: '21/CY/1', full_name: 'Ada', email: 'a@x.com', department: 'cybersecurity', level: '200L', created_at: '2026-10-01T00:00:00Z', classes_marked: 3, confirmed: false };

  it('asks before confirming, because other accounts lose the number', async () => {
    mocks.replies.admin_reg_accounts = { data: [account], error: null };
    render(<RegNumbers />);
    fireEvent.click(await screen.findByRole('button', { name: 'ID card matches' }));
    expect(mocks.calls.some(c => c.name === 'admin_confirm_reg')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Yes, confirm' }));
    await waitFor(() => expect(mocks.calls).toContainEqual({ name: 'admin_confirm_reg', args: { p_student_id: 'u1', p_confirmed: true } }));
  });

  it('asks for the migration when it is not applied', async () => {
    mocks.replies.admin_reg_accounts = { data: null, error: { code: 'PGRST202' } };
    render(<RegNumbers />);
    expect(await screen.findByText(/Apply migration 20261222150000/)).toBeInTheDocument();
  });
});
