import { useState } from 'react';
import { rpcAction } from '../utils/rpcAction';
import { flagsFor, pickNames } from '../utils/roomCheck';

/**
 * The lecturer's check that the people who checked in are in the room: a
 * headcount, and a few names to call out. The code, location and device all
 * come through the student's own browser, so this is the one check a student
 * at home cannot get past.
 */
export default function RoomCheck({ session, records, signals, presentCount, onHeadcount, onChecked }) {
  const [picked, setPicked]   = useState([]);
  const [count, setCount]     = useState(session.headcount ?? '');
  const [busy, setBusy]       = useState(false);
  const [message, setMessage] = useState(null);

  async function saveCount(e) {
    e.preventDefault();
    const headcount = Number(count);
    setBusy(true);
    const res = await rpcAction('set_session_headcount', { p_session_id: session.id, p_headcount: headcount }, 'Could not save the headcount.');
    setBusy(false);
    setMessage(res.ok ? null : res);
    if (res.ok) onHeadcount(headcount);
  }

  async function mark(record, seen, idChecked = false) {
    setBusy(true);
    const res = await rpcAction('record_room_check', {
      p_record_id: record.id, p_seen: seen, p_id_checked: idChecked,
    }, 'Could not save that. Please try again.');
    await onChecked();
    setBusy(false);
    setMessage({ ...res, text: `${record.full_name_snapshot || 'Student'}: ${res.text}` });
  }

  function pick() {
    const ids = pickNames(records, signals);
    setPicked(ids);
    setMessage(ids.length ? null : { ok: true, text: 'Everyone who checked in has been called.' });
  }

  const extra = session.headcount == null ? null : presentCount - session.headcount;
  // Anyone marked "not here" stays listed, so a mistake can be put right.
  const called = [
    ...picked.map(id => records.find(r => r.id === id)).filter(Boolean),
    ...records.filter(r => signals.get(r.id)?.seen === false && !picked.includes(r.id)),
  ];

  return (
    <section aria-labelledby="room-check" className="mb-6 rounded-xl border border-coffee-200 bg-cream p-4">
      <h2 id="room-check" className="text-sm font-medium text-ink">Room check</h2>
      <p className="mb-3 text-xs text-coffee-500">
        Catches students who checked in from somewhere else. Count the room, then call a few names. Show the
        code in full screen first, so the class does not see the notes about other students.
      </p>

      <form onSubmit={saveCount} className="flex flex-wrap items-center gap-2">
        <label htmlFor="headcount" className="text-sm text-ink">People in the room</label>
        <input
          id="headcount" type="number" min={0} max={5000} required
          value={count} onChange={e => setCount(e.target.value)}
          className="w-24 rounded-lg border border-coffee-300 bg-paper px-3 py-2 text-sm text-ink"
        />
        <button type="submit" disabled={busy || count === ''} className="btn-ghost text-sm disabled:opacity-60">Save count</button>
      </form>
      {extra !== null && (
        <p className={`mt-2 text-sm ${extra > 0 ? 'text-rust' : 'text-coffee-700'}`}>
          {extra > 0
            ? `${extra} more checked in than the ${session.headcount} you counted. Call names to find out who.`
            : `${presentCount} checked in, ${session.headcount} counted.`}
        </p>
      )}

      {called.length > 0 && (
        <ul className="mt-3 divide-y divide-coffee-200 rounded-lg border border-coffee-200 bg-paper">
          {called.map(r => {
            const signal = signals.get(r.id);
            const choice = (label, onClick, active) => (
              <button
                type="button" onClick={onClick} disabled={busy} aria-pressed={active}
                aria-label={`${r.full_name_snapshot || 'Student'}: ${label}`}
                className={`text-xs disabled:opacity-60 ${active ? 'btn-primary' : 'btn-ghost'}`}
              >
                {label}
              </button>
            );
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{r.full_name_snapshot || '(no name)'}</p>
                  <p className="font-mono text-xs text-coffee-500">
                    {r.reg_number_snapshot || 'no reg number'}{signal?.reg_status === 'confirmed' ? ' · confirmed' : ''}
                  </p>
                  {flagsFor(signal).map(f => <p key={f} className="text-xs text-rust">{f}</p>)}
                </div>
                <div className="flex flex-wrap gap-2">
                  {choice('Here', () => mark(r, true), signal?.seen === true)}
                  {signal?.reg_status !== 'confirmed' && r.reg_number_snapshot
                    && choice('Here, ID card matches', () => mark(r, true, true), false)}
                  {choice('Not here', () => mark(r, false), signal?.seen === false)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" onClick={pick} disabled={busy || !records.length} className="btn-ghost mt-3 text-sm disabled:opacity-60">
        {picked.length ? 'Pick 5 more' : 'Pick 5 names to call'}
      </button>
      {message && (
        <p role="status" className={`mt-2 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>
      )}
    </section>
  );
}
