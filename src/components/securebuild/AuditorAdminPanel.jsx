import { useCallback, useEffect, useState } from 'react';
import { STATUS_LABEL, RETURN_NOTE_MIN, RETURN_NOTE_MAX, auditorPayoutKobo, auditorSharePercent } from '../../data/securebuild/auditorProgramme';
import { formatNaira } from '../../data/plans';
import { sbRpc } from './useAuditorProgramme';
import { INPUT_CLASS } from './SbUi';

const day = (d) => (d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function Payout({ review, onDone }) {
  // Prefilled with the agreed share of what the builder actually paid.
  const owed = review.paid_at ? auditorPayoutKobo(review.amount_kobo) : null;
  const [naira, setNaira] = useState(owed ? String(owed / 100) : '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const save = async () => {
    const kobo = Math.round(Number(naira) * 100);
    if (!Number.isFinite(kobo) || kobo < 0 || naira.trim() === '') { setError('Enter the amount you transferred, in naira.'); return; }
    const r = await sbRpc('sb_admin_record_payout', { p_request: review.id, p_amount_kobo: kobo, p_note: note });
    if (r.error) setError(r.error); else onDone();
  };
  const id = `sb-pay-${review.id}`;
  return (
    <div className="flex flex-wrap items-end gap-2 mt-2">
      <div>
        <label htmlFor={`${id}-amt`} className="block text-xs text-coffee-600">Paid to auditor (₦)</label>
        <input id={`${id}-amt`} inputMode="numeric" value={naira} onChange={(e) => setNaira(e.target.value)} className={`${INPUT_CLASS} w-32 py-2`} />
      </div>
      <div className="flex-1 min-w-[10rem]">
        <label htmlFor={`${id}-note`} className="block text-xs text-coffee-600">Note (e.g. transfer reference)</label>
        <input id={`${id}-note`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={`${INPUT_CLASS} py-2`} />
      </div>
      <button type="button" className="btn-ghost text-sm" onClick={save}>Record payout</button>
      {owed && <p className="w-full text-xs text-coffee-600">Owed: {formatNaira(owed)} ({auditorSharePercent()}% of the {formatNaira(review.amount_kobo)} the builder paid).</p>}
      {error && <p className="w-full text-xs text-rust" role="alert">{error}</p>}
    </div>
  );
}

// A held review (an auditor's first two): publish it, or send it back with a note.
function HeldReview({ review, onAct }) {
  const [note, setNote] = useState('');
  const id = `sb-return-${review.id}`;
  return (
    <div className="mt-2 bg-cream border border-coffee-200 rounded-xl p-3">
      <p className="text-xs text-coffee-700 mb-2">This auditor is new: the builder sees nothing until you publish it.</p>
      <button type="button" className="btn-primary text-xs" onClick={() => onAct('sb_admin_publish_review', { p_request: review.id })}>Publish to the builder</button>
      <label htmlFor={id} className="block text-xs text-coffee-600 mt-3">Or tell the auditor what to change</label>
      <textarea id={id} rows={2} maxLength={RETURN_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} className={`${INPUT_CLASS} py-2 text-xs`} />
      <button type="button" className="btn-ghost text-xs mt-2" disabled={note.trim().length < RETURN_NOTE_MIN}
        onClick={() => onAct('sb_admin_return_review', { p_request: review.id, p_note: note })}>Send back to the auditor</button>
    </div>
  );
}

// Applications and review requests, on /securebuild/admin. Admin-only in the
// database (is_admin()); this component only arranges the answers.
export default function AuditorAdminPanel() {
  const [state, setState] = useState({ status: 'loading', auditors: [], reviews: [] });
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const [a, r] = await Promise.all([sbRpc('sb_admin_auditors'), sbRpc('sb_admin_reviews')]);
    if (a.notSetUp || r.notSetUp) { setState({ status: 'not_set_up', auditors: [], reviews: [] }); return; }
    if (a.error || r.error) { setState({ status: 'error', auditors: [], reviews: [] }); return; }
    setState({ status: 'ready', auditors: a.data ?? [], reviews: r.data ?? [] });
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const act = async (name, args) => {
    setError('');
    const r = await sbRpc(name, args);
    if (r.error) setError(r.error); else load();
  };

  return (
    <section aria-labelledby="sb-admin-auditors" className="mt-10">
      <h2 id="sb-admin-auditors" className="display-heading text-2xl text-ink mb-4">Student Auditor programme</h2>
      {state.status === 'loading' && <p className="text-sm text-coffee-600">Loading…</p>}
      {state.status === 'not_set_up' && <p className="text-sm text-coffee-700" role="status">Apply <code>20261208000000_securebuild_auditors.sql</code> to switch the programme on.</p>}
      {state.status === 'error' && <p className="text-sm text-rust" role="alert">Could not load the programme.</p>}
      {state.status === 'ready' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="bg-paper border border-coffee-200 rounded-2xl p-5">
            <h3 className="font-display text-lg font-bold text-ink mb-3">Auditors ({state.auditors.length})</h3>
            {state.auditors.length === 0 ? <p className="text-sm text-coffee-600">No applications yet.</p> : (
              <ul className="space-y-3">
                {state.auditors.map((a) => (
                  <li key={a.user_id} className="border-b border-coffee-100 pb-3 last:border-0 text-sm">
                    <p className="text-ink font-medium">{a.full_name || 'No name'} <span className="text-coffee-600 font-normal break-all">· {a.email}</span></p>
                    <p className="text-xs text-coffee-600">
                      {a.status} · {a.rooms_solved} rooms when applying, {a.rooms_now} now · {Number(a.reviews_submitted)} reviews · applied {day(a.applied_at)}
                    </p>
                    <p className="text-xs text-coffee-700 mt-1 whitespace-pre-line break-words">{a.motivation}</p>
                    <div className="flex gap-2 mt-2">
                      {a.status !== 'approved' && <button type="button" className="btn-ghost text-xs" onClick={() => act('sb_admin_set_auditor', { p_user: a.user_id, p_status: 'approved' })}>Approve</button>}
                      {a.status !== 'revoked' && <button type="button" className="btn-ghost text-xs text-rust" onClick={() => act('sb_admin_set_auditor', { p_user: a.user_id, p_status: 'revoked' })}>{a.status === 'approved' ? 'Revoke' : 'Refuse'}</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="bg-paper border border-coffee-200 rounded-2xl p-5">
            <h3 className="font-display text-lg font-bold text-ink mb-1">Review requests ({state.reviews.length})</h3>
            {state.reviews.some((r) => r.status === 'held') && (
              <p className="text-sm text-ember mb-3" role="status">{state.reviews.filter((r) => r.status === 'held').length} waiting for your check</p>
            )}
            {state.reviews.length === 0 ? <p className="text-sm text-coffee-600">No requests yet.</p> : (
              <ul className="space-y-3">
                {state.reviews.map((r) => (
                  <li key={r.id} className="border-b border-coffee-100 pb-3 last:border-0 text-sm">
                    <p className="text-ink font-medium break-words">{r.project_name} <span className="text-coffee-600 font-normal">· {STATUS_LABEL[r.status]}</span></p>
                    <p className="text-xs text-coffee-600 break-all">
                      Builder {r.owner_email} · {r.amount_kobo ? `${formatNaira(r.amount_kobo)}${r.paid_at ? ' paid' : ' unpaid'}` : 'free pilot'}
                      {r.auditor_email && ` · auditor ${r.auditor_email}`} · asked {day(r.created_at)}
                    </p>
                    {r.review_summary && (
                      <details className="mt-1">
                        <summary className="text-xs text-ink cursor-pointer">Read the review</summary>
                        <p className="text-xs text-coffee-800 mt-1 font-medium whitespace-pre-line">{r.review_summary}</p>
                        <p className="text-xs text-coffee-700 mt-1 whitespace-pre-line break-words">{r.review_body}</p>
                      </details>
                    )}
                    {r.paid_out_at && <p className="text-xs text-moss mt-1">Paid out {formatNaira(r.payout_kobo)} on {day(r.paid_out_at)}{r.payout_note ? ` · ${r.payout_note}` : ''}</p>}
                    <div className="flex flex-wrap gap-2 mt-2">
                      {['claimed', 'held'].includes(r.status) && <button type="button" className="btn-ghost text-xs" onClick={() => act('sb_admin_release_review', { p_request: r.id })}>Release to the queue</button>}
                      {['awaiting_payment', 'open', 'claimed', 'held'].includes(r.status) && <button type="button" className="btn-ghost text-xs text-rust" onClick={() => act('sb_admin_cancel_review', { p_request: r.id })}>Cancel{r.paid_at ? ' (refund by hand)' : ''}</button>}
                    </div>
                    {r.status === 'held' && <HeldReview review={r} onAct={act} />}
                    {r.status === 'submitted' && !r.paid_out_at && <Payout review={r} onDone={load} />}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {error && <p className="text-sm text-rust mt-3" role="alert">{error}</p>}
      <p className="text-xs text-coffee-600 mt-4">Payouts are made outside the app by bank transfer; recording one here does not move money. Cancelling a paid request does not refund it — refund it in the Paystack dashboard.</p>
    </section>
  );
}
