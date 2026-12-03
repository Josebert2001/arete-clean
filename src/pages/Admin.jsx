import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Lock, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useLecturer } from '../components/useLecturer';
import { getDepartment } from '../data/departments';
import NewOfferingForm from '../components/NewOfferingForm';
import SchemaHealth from '../components/SchemaHealth';
import { rpcAction } from '../utils/rpcAction';
import { FEATURE_LABELS, formatNaira } from '../data/plans';

/**
 * Admin console for attendance: who is a lecturer, which course offerings
 * exist, and which lecturers run each one. Everything that used to need the
 * Supabase SQL editor, except granting the very first admin.
 *
 * Like the lecturer pages, the gate here only decides what the UI shows. The
 * real boundary is in the database (migration 20260924000000): role changes
 * and user lookup go through admin-only SECURITY DEFINER functions, and the
 * offering tables carry admin-only write policies.
 *
 * Course reps (migration 20260925000000) are appointed here and then invite
 * their own cohort's lecturers; the invite log below is the admin's view of
 * everything they do.
 */
export default function Admin() {
  const { status: roleStatus, role } = useLecturer();
  const [staff, setStaff]         = useState([]);
  const [reps, setReps]           = useState([]);
  const [staffError, setStaffError] = useState('');

  const loadStaff = useCallback(async () => {
    const [staffRes, repRes] = await Promise.all([
      supabase.rpc('admin_list_staff'),
      supabase.rpc('admin_list_course_reps'),
    ]);
    // Handled separately: the staff list feeds the lecturer picker, and must
    // not go blank just because the course-reps function is missing (the
    // frontend can deploy before its migration is run by hand).
    if (!staffRes.error) setStaff(staffRes.data ?? []);
    if (!repRes.error) setReps(repRes.data ?? []);
    setStaffError(
      staffRes.error ? 'Could not load the staff list. Please reload.'
        : repRes.error ? 'Could not load course reps. Please reload.'
          : '',
    );
  }, []);

  useEffect(() => {
    if (role !== 'admin') return;
    (async () => { await loadStaff(); })();
  }, [role, loadStaff]);

  // Most actions touch more than one panel (approving an invite adds a
  // lecturer AND a course link; removing a rep cancels their invites), so any
  // change reloads the staff list and bumps `version`, which the other panels
  // reload on.
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => {
    loadStaff();
    setVersion(v => v + 1);
  }, [loadStaff]);

  if (roleStatus === 'loading') {
    return <Centered><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></Centered>;
  }
  if (roleStatus === 'error') {
    return <Centered><p className="text-coffee-700">Could not check your access. Please reload the page.</p></Centered>;
  }
  if (role !== 'admin') {
    return (
      <Centered>
        <Lock className="mb-3 h-6 w-6 text-coffee-400" />
        <h1 className="display-heading mb-2 text-2xl text-ink">Admins only</h1>
        <p className="text-coffee-700">This page is for setting up lecturers and courses for attendance.</p>
      </Centered>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">Admin</p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">Attendance setup</h1>
        <p className="mt-2 text-coffee-700">
          Make someone a lecturer, create the courses they teach, then assign them. Or appoint
          a course rep to invite their class's lecturers, and review what they did below.
        </p>
      </header>

      {staffError && <Alert>{staffError}</Alert>}

      <SchemaHealth />
      <StaffPanel staff={staff} reps={reps} onChange={changed} />
      <RepsPanel reps={reps} onChange={changed} />
      <OfferingsPanel staff={staff} version={version} />
      <RemovalRequests version={version} onChange={changed} />
      <InviteLog version={version} onChange={changed} />
      <AttendanceChanges />
      <ReportedMaterials />
      <ClassNoteReview />
      <BillingSummary />
    </div>
  );
}

function BillingSummary() {
  const [summary, setSummary] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.rpc('admin_billing_summary');
        if (error) throw error;
        if (!data) throw new Error('No billing summary returned');
        if (cancelled) return;
        setSummary(data);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        // The frontend may deploy before this migration is applied by hand.
        const missing = err.code === 'PGRST202' || err.code === '42883'
          || /could not find the function/i.test(err.message || '');
        setStatus(missing ? 'missing' : 'error');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const figures = summary ? [
    ['Successful revenue · total', formatNaira(summary.payments.revenue_kobo)],
    ['Successful revenue · last 30 days', formatNaira(summary.payments.revenue_30d_kobo)],
    ['Active passes', summary.passes.active],
    ['Passes expiring · next 14 days', summary.passes.expiring_14d],
    ['Signups · last 7 days', summary.usage.signups_7d],
    ['Signups · last 30 days', summary.usage.signups_30d],
    ['Weekly active students', summary.usage.weekly_active],
    ['Active passes / weekly active', summary.conversion == null ? '—'
      : `${(summary.conversion * 100).toLocaleString('en-NG', { maximumFractionDigits: 1 })}%`],
  ] : [];

  return (
    <section className="mt-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Premium and usage</h2>
      {status === 'loading' && <Loader2 className="mt-4 h-5 w-5 animate-spin text-coffee-500" />}
      {status === 'missing' && <p className="mt-2 text-sm text-coffee-700">Apply migration 20261108030000 to see payments.</p>}
      {status === 'error' && <p className="mt-2 text-sm text-rust">Could not load payments and usage. Please reload the page.</p>}
      {status === 'ready' && <>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {figures.map(([label, value]) => <div key={label}>
            <dt className="text-xs text-coffee-600">{label}</dt>
            <dd className="font-mono text-lg text-ink">{value}</dd>
          </div>)}
        </dl>
        <p className="mt-3 text-xs text-coffee-600">Weekly active: students who synced progress in the last 7 days.</p>
        <h3 className="mt-5 font-medium text-ink">Payments by status</h3>
        <ul className="mt-2 text-sm text-coffee-700">
          {Object.entries(summary.payments.counts).map(([paymentStatus, count]) =>
            <li key={paymentStatus}>{paymentStatus}: {count}</li>)}
          {Object.keys(summary.payments.counts).length === 0 && <li>No payments yet.</li>}
        </ul>
        <h3 className="mt-5 font-medium text-ink">Monthly revenue (UTC)</h3>
        <table className="mt-2 w-full text-left text-sm text-coffee-700">
          <thead><tr><th scope="col" className="py-1">Month</th><th scope="col">Successful revenue</th></tr></thead>
          <tbody>{summary.payments.monthly.map(month => <tr key={month.month} className="border-t border-coffee-200">
            <th scope="row" className="py-2 font-normal">{month.month}</th>
            <td>{formatNaira(month.revenue_kobo)}</td>
          </tr>)}</tbody>
        </table>
        <h3 className="mt-5 font-medium text-ink">Students who used each tool today</h3>
        <p className="mt-1 text-xs text-coffee-600">Counted per open 24-hour window. These counters only run while payments are switched on.</p>
        <ul className="mt-2 text-sm text-coffee-700">
          {Object.entries(summary.usage.daily_students).map(([bucket, count]) =>
            <li key={bucket}>{FEATURE_LABELS[bucket.replace(/^daily:/, '')] ?? bucket}: {count}</li>)}
          {Object.keys(summary.usage.daily_students).length === 0 && <li>No open daily windows.</li>}
        </ul>
      </>}
    </section>
  );
}

function ReportedMaterials() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_material_reports');
    if (error) { setStatus(error.code === 'PGRST202' || error.code === '42883' ? 'missing' : 'error'); return; }
    setItems(data ?? []);
    setStatus('ready');
  }, []);
  useEffect(() => { (async () => { await load(); })(); }, [load]);

  async function decide(item, action) {
    setBusy(true);
    setMessage(null);
    if (action === 'delete') {
      const { error: rowError } = await supabase.from('course_materials').delete().eq('id', item.material_id);
      if (rowError) setMessage({ ok: false, text: 'Could not delete the material row.' });
      else {
        const { error: objectError } = await supabase.storage.from('course-materials').remove([item.file_path]);
        setMessage(objectError
          ? { ok: false, text: 'The row was removed, but the file could not be removed from storage. Contact the storage administrator.' }
          : { ok: true, text: 'Material permanently deleted.' });
      }
    } else {
      setMessage(await rpcAction('moderate_material', { p_material_id: item.material_id, p_action: action, p_note: null }, 'Could not review this material.'));
    }
    setBusy(false);
    await load();
  }

  if (status === 'missing') return null;
  return <section className="mt-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
    <h2 className="font-display text-xl font-bold text-ink">Reported materials</h2>
    <p className="mb-4 text-sm text-coffee-700">Open reports grouped by file.</p>
    {message && <p role="status" className={`mb-3 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>}
    {status === 'loading' && <Loader2 className="h-5 w-5 animate-spin text-coffee-500" />}
    {status === 'error' && <p className="text-sm text-rust">Could not load reports.</p>}
    {status === 'ready' && (items.length === 0 ? <p className="text-sm text-coffee-700">No open reports.</p> :
      <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
        {items.map(item => <li key={item.material_id} className="px-4 py-3">
          <p className="text-sm font-medium text-ink">{item.course_code} · {item.display_name}</p>
          <p className="text-xs text-coffee-600">{item.report_count} report{Number(item.report_count) === 1 ? '' : 's'} · {item.reasons} · {item.moderation_status}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {['hide', 'restore', 'dismiss', 'delete'].map(action => <button key={action} type="button" disabled={busy} onClick={() => decide(item, action)} className="text-xs font-medium text-coffee-700 underline hover:text-rust">{action === 'delete' ? 'Delete permanently' : action[0].toUpperCase() + action.slice(1)}</button>)}
          </div>
        </li>)}
      </ul>)}
  </section>;
}

function RemovalRequests({ version, onChange }) {
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_removal_requests', { p_pending_only: true });
    if (error) {
      // The frontend may arrive before the migration is applied by hand.
      setStatus(error.code === 'PGRST202' || error.code === '42883' ? 'missing' : 'error');
      return;
    }
    setRequests(data ?? []);
    setStatus('ready');
  }, []);

  useEffect(() => { (async () => { await load(); })(); }, [load, version]);

  async function decide(requestId, approve) {
    setBusy(true);
    setMessage(null);
    const res = await rpcAction('admin_decide_removal', {
      p_request_id: requestId, p_approve: approve,
    }, 'Could not decide the removal request. Please try again.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  if (status === 'missing') return null;

  return (
    <section className="mt-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Lecturer removal requests</h2>
      <p className="mb-4 text-sm text-coffee-700">Review the rep&apos;s reason and course history before removing a lecturer.</p>
      {message && <p role="status" className={`mb-4 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>}
      {status === 'loading' && <Loader2 className="h-5 w-5 animate-spin text-coffee-500" />}
      {status === 'error' && <p className="text-sm text-rust">Could not load removal requests. Please reload the page.</p>}
      {status === 'ready' && (requests.length === 0
        ? <p className="text-sm text-coffee-700">No pending lecturer removal requests.</p>
        : <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
          {requests.map(r => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0 text-sm text-ink">
                <p className="font-medium">{r.lecturer_name || r.lecturer_email || 'Unknown lecturer'} · {r.course_code}</p>
                <p className="text-xs text-coffee-500">{r.lecturer_email} · {getDepartment(r.department).name} {r.level} · {r.academic_session}</p>
                <p className="text-xs text-coffee-500">Requested by {r.requester_name || 'unknown'} on {new Date(r.created_at).toLocaleDateString()} · {r.classes_held} class{Number(r.classes_held) === 1 ? '' : 'es'} held</p>
                <p className="mt-2 whitespace-pre-wrap">{r.reason}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => decide(r.id, true)} className="btn-primary text-xs">Approve removal</button>
                <button type="button" disabled={busy} onClick={() => decide(r.id, false)} className="btn-ghost text-xs text-rust">Reject removal</button>
              </div>
            </li>
          ))}
        </ul>)}
    </section>
  );
}

// ── Lecturers ──────────────────────────────────────────────────────────────
function StaffPanel({ staff, reps, onChange }) {
  const { user } = useAuth();
  const [query, setQuery]     = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy]       = useState(false);
  const [message, setMessage] = useState(null); // { ok, text }
  const [confirmRemove, setConfirmRemove] = useState(null);

  async function search(e) {
    e.preventDefault();
    if (query.trim().length < 3) {
      setMessage({ ok: false, text: 'Type at least 3 characters of an email, name or reg number.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    const { data, error } = await supabase.rpc('admin_find_users', { p_query: query.trim() });
    setBusy(false);
    if (error) { setMessage({ ok: false, text: 'Search failed. Please try again.' }); return; }
    setResults(data ?? []);
  }

  async function setRole(userId, nextRole) {
    setBusy(true);
    setMessage(null);
    const res = await rpcAction('admin_set_role', { p_user_id: userId, p_role: nextRole }, 'Could not change the role. Please try again.');
    setBusy(false);
    setConfirmRemove(null);
    setMessage(res);
    if (res.ok) {
      setResults(rs => rs?.map(r => (r.id === userId ? { ...r, role: nextRole } : r)) ?? rs);
      onChange();
    }
  }

  async function makeRep(person) {
    setMessage(null);
    setBusy(true);
    const res = await rpcAction('admin_set_course_rep', {
      p_user_id: person.id, p_department: person.department, p_level: person.level,
    }, 'Could not appoint the course rep. Please try again.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  const repIds = new Set(reps.map(r => r.id));

  function roleButtons(person) {
    if (person.id === user?.id) return <span className="text-xs text-coffee-500">You</span>;
    if (repIds.has(person.id)) return <span className="text-xs text-coffee-500">Course rep</span>;
    if (confirmRemove === person.id) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-rust">Removes them from all their courses.</span>
          <button type="button" disabled={busy} onClick={() => setRole(person.id, null)} className="btn-primary text-xs">Confirm remove</button>
          <button type="button" onClick={() => setConfirmRemove(null)} className="btn-ghost text-xs">Cancel</button>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap gap-2">
        {person.role !== 'lecturer' && (
          <button type="button" disabled={busy} onClick={() => setRole(person.id, 'lecturer')} className="btn-ghost text-xs">Make lecturer</button>
        )}
        {person.role !== 'admin' && (
          <button type="button" disabled={busy} onClick={() => setRole(person.id, 'admin')} className="btn-ghost text-xs">Make admin</button>
        )}
        {/* A rep is scoped to the class on their own profile — no class, no button. */}
        {/* 'general' is foundation mode — many programmes, not one class. */}
        {!person.role && person.department && person.department !== 'general' && person.level && (
          <button type="button" disabled={busy} onClick={() => makeRep(person)} className="btn-ghost text-xs">
            Make course rep ({getDepartment(person.department).name} {person.level})
          </button>
        )}
        {person.role && (
          <button type="button" disabled={busy} onClick={() => setConfirmRemove(person.id)} className="btn-ghost text-xs text-rust">Remove role</button>
        )}
      </div>
    );
  }

  return (
    <section className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Lecturers and course reps</h2>
      <p className="mb-4 text-sm text-coffee-700">
        The lecturer must have signed in to Areté once before you can find them.
      </p>

      <form onSubmit={search} className="mb-4 flex flex-wrap gap-2">
        <label htmlFor="admin-user-search" className="sr-only">Email, name or reg number</label>
        <input
          id="admin-user-search"
          type="text" value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Email, name or reg number"
          className="min-w-0 flex-1 rounded-lg border border-coffee-300 bg-paper px-3 py-2 text-sm text-ink"
        />
        <button type="submit" disabled={busy} className="btn-primary inline-flex items-center gap-1.5 text-sm disabled:opacity-60">
          <Search className="h-4 w-4" /> Search
        </button>
      </form>

      {message && (
        <p role="status" className={`mb-4 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>
      )}

      {results && (
        results.length === 0 ? (
          <p className="mb-6 text-sm text-coffee-700">Nobody found. Check the spelling, or ask them to sign in once first.</p>
        ) : (
          <ul className="mb-6 divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
            {results.map(r => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <PersonLabel person={r} />
                {roleButtons(r)}
              </li>
            ))}
          </ul>
        )
      )}

      <h3 className="mb-2 text-sm font-medium text-ink">Current staff ({staff.length})</h3>
      {staff.length === 0 ? (
        <p className="text-sm text-coffee-700">No lecturers yet. Search above to add one.</p>
      ) : (
        <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
          {staff.map(s => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <PersonLabel person={s} />
              {roleButtons(s)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PersonLabel({ person }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium text-ink">
        {person.full_name || person.email}
        {person.role && (
          <span className="ml-2 rounded-md bg-ember/15 px-1.5 py-0.5 align-middle text-xs font-medium capitalize text-ember">{person.role}</span>
        )}
      </p>
      <p className="truncate text-xs text-coffee-500">
        {person.email}{person.reg_number ? ` · ${person.reg_number}` : ''}
      </p>
    </div>
  );
}

// ── Course reps ────────────────────────────────────────────────────────────
function RepsPanel({ reps, onChange }) {
  const [busy, setBusy]       = useState(false);
  const [message, setMessage] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  async function remove(rep) {
    setBusy(true);
    setMessage(null);
    setConfirmId(null);
    const res = await rpcAction('admin_set_course_rep', {
      p_user_id: rep.id, p_department: null, p_level: null,
    }, 'Could not remove the course rep.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  async function renew(rep, nextLevel) {
    setBusy(true);
    setMessage(null);
    const res = await rpcAction('admin_renew_course_rep', {
      p_user_id: rep.id, p_next_level: nextLevel,
    }, 'Could not renew the course rep. The terms migration may not be installed yet.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  return (
    <section className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Course reps ({reps.length})</h2>
      <p className="mb-4 text-sm text-coffee-700">
        A rep can create courses and invite lecturers for their own class only. They stay a
        student: they still check in, and cannot mark attendance. Removing a rep keeps the
        lecturers they added; review those in the invite log.
      </p>
      {message && (
        <p role="status" className={`mb-4 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>
      )}
      {reps.length === 0 ? (
        <p className="text-sm text-coffee-700">No course reps yet. Search for a student above and choose Make course rep.</p>
      ) : (
        <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
          {reps.map(r => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{r.full_name || r.email}</p>
                <p className="truncate text-xs text-coffee-500">
                  {getDepartment(r.department).name} · {r.level} · {r.email}
                  {r.academic_session && ` · ${r.academic_session}`}
                </p>
                {r.active === false && <span className="text-xs font-medium text-rust">Expired</span>}
              </div>
              {r.active === false && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => renew(r, false)} className="btn-ghost text-xs">Renew (same level)</button>
                  {r.level !== '400L' && <button type="button" disabled={busy} onClick={() => renew(r, true)} className="btn-ghost text-xs">Renew at {`${Number.parseInt(r.level, 10) + 100}L`}</button>}
                </div>
              )}
              {confirmId === r.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-rust">Also cancels every open invite they sent.</span>
                  <button type="button" disabled={busy} onClick={() => remove(r)} className="btn-primary text-xs">Confirm remove</button>
                  <button type="button" onClick={() => setConfirmId(null)} className="btn-ghost text-xs">Cancel</button>
                </div>
              ) : (
                <button type="button" disabled={busy} onClick={() => setConfirmId(r.id)} className="btn-ghost text-xs text-rust">
                  Remove as rep
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ── Invite log ─────────────────────────────────────────────────────────────
const INVITE_STATUS = {
  pending:  { label: 'Pending',   className: 'bg-ember/15 text-ember' },
  awaiting_approval: { label: 'Needs your approval', className: 'bg-rust/15 text-rust' },
  accepted: { label: 'On course', className: 'bg-moss/15 text-moss' },
  revoked:  { label: 'Cancelled', className: 'bg-coffee-100 text-coffee-600' },
  removed:  { label: 'Removed',   className: 'bg-coffee-100 text-coffee-600' },
};

function InviteLog({ version, onChange }) {
  const [status, setStatus]   = useState('loading');
  const [invites, setInvites] = useState([]);
  const [busy, setBusy]       = useState(false);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_invites');
    if (error) { setStatus('error'); return; }
    const now = Date.now();
    setInvites((data ?? []).map(i => ({
      ...i,
      account_age_days: i.accepted_by_joined_at
        ? Math.floor((now - new Date(i.accepted_by_joined_at).getTime()) / 86400000)
        : null,
    })));
    setStatus('ready');
  }, []);

  useEffect(() => { (async () => { await load(); })(); }, [load, version]);

  async function decide(invite, approve) {
    setBusy(true);
    setMessage(null);
    const res = await rpcAction('admin_decide_invite', { p_invite_id: invite.id, p_approve: approve }, 'Could not update the invite.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  async function revoke(invite) {
    setBusy(true);
    setMessage(null);
    const res = await rpcAction('revoke_lecturer_invite', { p_invite_id: invite.id }, 'Could not update the invite.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  return (
    <section className="mt-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Invite log</h2>
      <p className="mb-4 text-sm text-coffee-700">
        Every lecturer invite sent by a course rep (or by you), newest first. Someone who
        is not yet a lecturer only becomes one when you approve them here. Before
        approving, check the account: a new account, a reg number, or any classes
        attended as a student all point to a student&apos;s second account.
      </p>
      {message && (
        <p role="status" className={`mb-4 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>
      )}
      {status === 'loading' && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></div>}
      {status === 'error' && <p className="text-sm text-rust">Could not load the invite log. Please reload the page.</p>}
      {status === 'ready' && (
        invites.length === 0 ? (
          <p className="text-sm text-coffee-700">No invites yet.</p>
        ) : (
          <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
            {invites.map(i => {
              const expired = i.status === 'pending' && new Date(i.expires_at) < new Date();
              const badge = expired ? { label: 'Expired', className: 'bg-coffee-100 text-coffee-600' } : INVITE_STATUS[i.status];
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {i.accepted_by_name || i.email}
                      <span className={`ml-2 rounded-md px-1.5 py-0.5 align-middle text-xs font-medium ${badge.className}`}>{badge.label}</span>
                    </p>
                    <p className="truncate text-xs text-coffee-500">
                      {i.course_code} · {getDepartment(i.department).name} {i.level} · {i.academic_session}
                      {' · invited by '}{i.invited_by_name || 'unknown'} on {new Date(i.created_at).toLocaleDateString()}
                    </p>
                    {i.is_reinstatement && <p className="text-xs font-medium text-rust">Reinstatement after removal — review before approving</p>}
                    {i.accepted_by_email && <AccountEvidence invite={i} />}
                  </div>
                  {i.status === 'awaiting_approval' && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => decide(i, true)} className="btn-primary text-xs">Approve</button>
                      <button type="button" disabled={busy} onClick={() => decide(i, false)} className="btn-ghost text-xs text-rust">Reject</button>
                    </div>
                  )}
                  {(i.status === 'accepted' || (i.status === 'pending' && !expired)) && (
                    <button type="button" disabled={busy} onClick={() => revoke(i)} className="btn-ghost text-xs text-rust">
                      {i.status === 'accepted' ? 'Remove from course' : 'Cancel invite'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )
      )}
    </section>
  );
}

// What the admin needs to judge a would-be lecturer. Reg number alone isn't
// enough — it's optional, and a fresh second account has none.
function AccountEvidence({ invite: i }) {
  const ageDays = i.account_age_days;
  const attended = Number(i.accepted_by_classes_attended ?? 0);
  const warn = 'font-medium text-rust';
  return (
    <p className="text-xs text-coffee-500">
      Accepted by {i.accepted_by_email}
      {' · '}
      {ageDays === null ? 'account age unknown'
        : <span className={ageDays < 14 ? warn : undefined}>account {ageDays === 0 ? 'created today' : `${ageDays} days old`}</span>}
      {' · '}
      <span className={attended > 0 ? warn : undefined}>
        {attended > 0 ? `checked in to ${attended} class${attended === 1 ? '' : 'es'} as a student` : 'no classes attended as a student'}
      </span>
      {i.accepted_by_reg && <span className={warn}> · reg number {i.accepted_by_reg} (a student account)</span>}
    </p>
  );
}

// ── Attendance changes (audit log) ─────────────────────────────────────────
const ACTION_LABEL = { insert: 'Added', update: 'Changed', delete: 'Deleted' };

function AttendanceChanges() {
  const [status, setStatus]         = useState('loading');
  const [changes, setChanges]       = useState([]);
  const [flaggedOnly, setFlaggedOnly] = useState(true);
  // Toggling the filter fast can leave an older (slower, unfiltered) reply
  // landing last; only the newest request may write state.
  const loadToken = useRef(0);

  const load = useCallback(async () => {
    const token = ++loadToken.current;
    setStatus('loading');
    const { data, error } = await supabase.rpc('admin_list_attendance_changes', { p_flagged_only: flaggedOnly });
    if (token !== loadToken.current) return;
    if (error) { setStatus('error'); return; }
    setChanges(data ?? []);
    setStatus('ready');
  }, [flaggedOnly]);

  useEffect(() => { (async () => { await load(); })(); }, [load]);

  return (
    <section className="mt-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Attendance changes</h2>
      <p className="mb-4 text-sm text-coffee-700">
        Every attendance mark a lecturer added, changed or deleted by hand. Flagged: the
        student is a course rep, or the lecturer was brought in by a rep&apos;s invite. Both
        together on one row is the pattern to check first.
      </p>
      <label className="mb-4 inline-flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={flaggedOnly} onChange={e => setFlaggedOnly(e.target.checked)} />
        Flagged only
      </label>

      {status === 'loading' && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></div>}
      {status === 'error' && <p className="text-sm text-rust">Could not load attendance changes. Please reload the page.</p>}
      {status === 'ready' && (
        changes.length === 0 ? (
          <p className="text-sm text-coffee-700">{flaggedOnly ? 'Nothing flagged.' : 'No manual changes yet.'}</p>
        ) : (
          <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
            {changes.map(c => (
              <li key={c.id} className="px-4 py-3">
                <p className="font-medium text-ink">
                  {ACTION_LABEL[c.action]} · {c.student_name || 'Unknown student'}
                  {c.student_reg ? ` (${c.student_reg})` : ''}
                  {c.student_is_rep && <Flag>Course rep</Flag>}
                  {c.actor_invited_by_rep && <Flag>Lecturer via rep invite</Flag>}
                </p>
                <p className="text-xs text-coffee-500">
                  {c.course_code ?? 'Deleted course'}{c.held_on ? ` · class of ${c.held_on}` : ''}
                  {' · by '}{c.actor_name || 'unknown'} ({c.actor_role})
                  {' · '}{new Date(c.changed_at).toLocaleString()}
                </p>
                <p className="text-xs text-coffee-700">
                  {c.old_status && c.new_status ? `${c.old_status} → ${c.new_status}` : (c.new_status || c.old_status)}
                  {c.reason ? ` · reason: ${c.reason}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}

function Flag({ children }) {
  return <span className="ml-2 rounded-md bg-rust/15 px-1.5 py-0.5 align-middle text-xs font-medium text-rust">{children}</span>;
}

// ── Course offerings ───────────────────────────────────────────────────────
function OfferingsPanel({ staff, version }) {
  const [status, setStatus]       = useState('loading');
  const [offerings, setOfferings] = useState([]);
  const [links, setLinks]         = useState([]);
  const [error, setError]         = useState('');
  const [busy, setBusy]           = useState(false);

  const load = useCallback(async () => {
    const [offRes, linkRes] = await Promise.all([
      supabase.from('course_offerings').select('*')
        .order('academic_session', { ascending: false })
        .order('course_code'),
      supabase.from('offering_lecturers').select('offering_id, lecturer_id'),
    ]);
    if (offRes.error || linkRes.error) { setStatus('error'); return; }
    setOfferings(offRes.data ?? []);
    setLinks(linkRes.data ?? []);
    setStatus('ready');
  }, []);

  useEffect(() => { (async () => { await load(); })(); }, [load, version]);

  const staffById = useMemo(() => new Map(staff.map(s => [s.id, s])), [staff]);

  async function assign(offeringId, lecturerId) {
    if (!lecturerId) return;
    setBusy(true);
    setError('');
    const { error: e } = await supabase.from('offering_lecturers').insert({ offering_id: offeringId, lecturer_id: lecturerId });
    setBusy(false);
    if (e) { setError(e.code === '23505' ? 'That lecturer is already on this course.' : 'Could not assign the lecturer.'); return; }
    load();
  }

  async function unassign(offeringId, lecturerId) {
    setBusy(true);
    setError('');
    const { error: e } = await supabase.from('offering_lecturers').delete()
      .eq('offering_id', offeringId).eq('lecturer_id', lecturerId);
    setBusy(false);
    if (e) { setError('Could not remove the lecturer.'); return; }
    load();
  }

  return (
    <section className="rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Courses</h2>
      <p className="mb-4 text-sm text-coffee-700">
        A course here is one run of a course, e.g. CYB 224 for 200L in 2026/2027. Students
        whose profile has the same department and level can check in to it.
      </p>

      <NewOfferingForm onCreated={load} />

      {error && <Alert>{error}</Alert>}

      {status === 'loading' && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></div>}
      {status === 'error' && <p className="text-sm text-rust">Could not load courses. Please reload the page.</p>}
      {status === 'ready' && (
        offerings.length === 0 ? (
          <p className="text-sm text-coffee-700">No courses yet. Create the first one above.</p>
        ) : (
          <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
            {offerings.map(o => {
              const assigned = links.filter(l => l.offering_id === o.id).map(l => l.lecturer_id);
              const available = staff.filter(s => !assigned.includes(s.id));
              return (
                <li key={o.id} className="px-4 py-3">
                  <p className="font-medium text-ink">
                    {o.course_code}{o.course_title ? ` · ${o.course_title}` : ''}
                  </p>
                  <p className="text-xs text-coffee-500">
                    {getDepartment(o.department).name} · {o.level} · {o.academic_session} · needs {o.threshold_pct}%
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {assigned.length === 0 && <span className="text-xs text-rust">No lecturer assigned</span>}
                    {assigned.map(id => {
                      const s = staffById.get(id);
                      return (
                        <span key={id} className="inline-flex items-center gap-1 rounded-md bg-coffee-100 px-2 py-0.5 text-xs text-coffee-700">
                          {s?.full_name || s?.email || 'Former lecturer'}
                          <button
                            type="button" disabled={busy}
                            onClick={() => unassign(o.id, id)}
                            aria-label={`Remove ${s?.full_name || s?.email || 'lecturer'} from ${o.course_code}`}
                            className="text-coffee-500 hover:text-rust"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                    {available.length > 0 && (
                      <select
                        id={`assign-${o.id}`}
                        aria-label={`Assign a lecturer to ${o.course_code}`}
                        value=""
                        disabled={busy}
                        onChange={e => assign(o.id, e.target.value)}
                        className="rounded-lg border border-coffee-300 bg-paper px-2 py-1 text-xs text-ink"
                      >
                        <option value="">+ Assign lecturer…</option>
                        {available.map(s => (
                          <option key={s.id} value={s.id}>{s.full_name || s.email}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )
      )}
    </section>
  );
}

// Course reps' uploads (often OCR'd photos and scans) waiting to become class
// notes, grouped by course so the pages of one lecture can be published as one
// note. Below the queue, every reviewed note can be edited, withdrawn,
// republished, or sent back to the queue. Needs migrations 20261203010000 and
// 20261203020000; hidden before the first, and says so before the second.
const missingFn = (e) => e?.code === 'PGRST202' || e?.code === '42883';
const stripExt = (name) => String(name ?? '').replace(/\.[a-z0-9]+$/i, '');
const STATUS_LABEL = { published: 'Published', withdrawn: 'Withdrawn', rejected: 'Rejected' };

function ClassNoteReview() {
  const [candidates, setCandidates] = useState([]);
  const [notes, setNotes] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [candRes, notesRes] = await Promise.all([
      supabase.rpc('admin_class_note_candidates'),
      supabase.rpc('admin_class_notes_overview'),
    ]);
    if (missingFn(candRes.error)) { setStatus('missing'); return; }
    if (missingFn(notesRes.error)) { setStatus('upgrade'); return; }
    if (candRes.error || notesRes.error) { setStatus('error'); return; }
    setCandidates(candRes.data ?? []);
    setNotes(notesRes.data ?? []);
    setStatus('ready');
  }, []);
  useEffect(() => { (async () => { await load(); })(); }, [load]);

  // One group per course pool, in the order its first upload arrived.
  const groups = useMemo(() => {
    const byKey = new Map();
    for (const c of candidates) {
      const key = `${c.course_slug}|${c.department}`;
      if (!byKey.has(key)) byKey.set(key, { key, courseCode: c.course_code, items: [] });
      byKey.get(key).items.push(c);
    }
    return [...byKey.values()];
  }, [candidates]);

  async function act(name, args, failText) {
    setBusy(true);
    setMessage(null);
    const result = await rpcAction(name, args, failText);
    setMessage(result);
    setBusy(false);
    await load();
    return result;
  }

  if (status === 'missing') return null;
  return <section className="mt-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
    <h2 className="font-display text-xl font-bold text-ink">Class notes to review</h2>
    <p className="mb-4 text-sm text-coffee-700">
      Course reps&apos; uploads with readable text, grouped by course. Tick the uploads that belong together (the pages of
      one lecture), fix any OCR mistakes, and publish them as one note. Students see that a rep shared them and an admin
      checked them, not that a lecturer did.
    </p>
    {message && <p role="status" className={`mb-3 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>}
    {status === 'loading' && <Loader2 className="h-5 w-5 animate-spin text-coffee-500" />}
    {status === 'error' && <p className="text-sm text-rust">Could not load class notes. Please reload.</p>}
    {status === 'upgrade' && <p className="text-sm text-rust">
      Apply <code>20261203020000_class_notes_editing.sql</code> in the Supabase SQL editor to review class notes.
    </p>}
    {status === 'ready' && (groups.length === 0
      ? <p className="text-sm text-coffee-700">Nothing waiting for review.</p>
      : <div className="space-y-5">
        {groups.map(g => <CandidateGroup key={g.key} group={g} busy={busy}
          onPublish={(ids, title, body) => act('admin_publish_class_note', { p_material_ids: ids, p_title: title, p_body: body }, 'Could not publish these notes.')}
          onReject={(c) => act('admin_reject_class_note_candidate', { p_material_id: c.material_id }, 'Could not reject this upload.')} />)}
      </div>)}
    {status === 'ready' && notes.length > 0 && <>
      <h3 className="mb-2 mt-6 text-sm font-semibold text-ink">Reviewed ({notes.length})</h3>
      <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
        {notes.map(n => <ReviewedNote key={n.id} note={n} busy={busy}
          onSave={(title, body) => act('admin_edit_class_note', { p_id: n.id, p_title: title, p_body: body }, 'Could not save these changes.')}
          onStatus={(next) => act('admin_set_class_note_status', { p_id: n.id, p_status: next }, 'Could not change these notes.')}
          onReopen={() => act('admin_reopen_class_note', { p_id: n.id }, 'Could not send these notes back to the queue.')} />)}
      </ul>
    </>}
  </section>;
}

// One course's waiting uploads and a single editor for the note made from the
// ticked ones. The text is rebuilt from the ticked uploads until the admin edits
// it; after that a button rebuilds it on request, so edits are never lost to a
// stray tick.
function CandidateGroup({ group, busy, onPublish, onReject }) {
  const { items, courseCode } = group;
  // null = the default: the oldest waiting upload. Reset to it after a publish,
  // since the uploads just published have left the queue.
  const [picked, setPicked] = useState(null);
  const [edited, setEdited] = useState(null); // { title, body } once the admin types
  // Ticks only for uploads still in the queue, in upload order.
  const liveSelected = (picked ?? [items[0].material_id]).filter(id => items.some(c => c.material_id === id));
  const ticked = items.filter(c => liveSelected.includes(c.material_id));
  const built = {
    title: stripExt(ticked[0]?.display_name),
    body: ticked.map(c => c.extracted_text ?? '').join('\n\n'),
  };
  const draft = edited ?? built;
  const idBase = `class-note-${group.key.replace(/[^a-z0-9]/gi, '-')}`;

  function toggle(id) {
    const sel = liveSelected;
    setPicked(sel.includes(id) ? sel.filter(x => x !== id)
      : items.map(c => c.material_id).filter(x => x === id || sel.includes(x)));
  }

  async function publish() {
    const result = await onPublish(liveSelected, draft.title, draft.body);
    if (result.ok) { setEdited(null); setPicked(null); }
  }

  return <div className="rounded-xl border border-coffee-200 bg-paper p-4">
    <p className="mb-2 text-sm font-semibold text-ink">{courseCode} · {items.length} upload{items.length === 1 ? '' : 's'}</p>
    <ul className="mb-3 space-y-2">
      {items.map(c => {
        const boxId = `${idBase}-${c.material_id}`;
        return <li key={c.material_id} className="flex items-start gap-2">
          <input id={boxId} type="checkbox" className="mt-1" checked={liveSelected.includes(c.material_id)}
            onChange={() => toggle(c.material_id)} />
          <label htmlFor={boxId} className="flex-1 text-xs text-coffee-700">
            <span className="font-medium text-ink">Include {c.display_name}</span>
            {' · '}{new Date(c.uploaded_at).toLocaleDateString('en-GB')}{c.description ? ` · ${c.description}` : ''}
            <span className="mt-0.5 block line-clamp-2 text-coffee-600">{c.extracted_text}</span>
          </label>
          <button type="button" disabled={busy} onClick={() => onReject(c)} aria-label={`Reject ${c.display_name}`}
            className="text-xs font-medium text-coffee-700 underline hover:text-rust disabled:opacity-50">Reject</button>
        </li>;
      })}
    </ul>
    {liveSelected.length > 0 && <>
      <label htmlFor={`${idBase}-title`} className="mb-1 block text-xs font-medium text-coffee-700">Title</label>
      <input id={`${idBase}-title`} type="text" maxLength={200} value={draft.title}
        onChange={e => setEdited({ ...draft, title: e.target.value })}
        className="mb-3 w-full rounded-lg border border-coffee-300 bg-cream px-3 py-2 text-sm text-ink" />
      <label htmlFor={`${idBase}-body`} className="mb-1 block text-xs font-medium text-coffee-700">Notes text (plain text; a blank line starts a new paragraph)</label>
      <textarea id={`${idBase}-body`} rows={10} maxLength={50000} value={draft.body}
        onChange={e => setEdited({ ...draft, body: e.target.value })}
        className="w-full rounded-lg border border-coffee-300 bg-cream px-3 py-2 font-mono text-xs leading-relaxed text-ink" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || !draft.title.trim() || !draft.body.trim()} onClick={publish}
          className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-cream disabled:opacity-50">
          {liveSelected.length === 1 ? `Publish to ${courseCode}` : `Publish ${liveSelected.length} uploads as one note to ${courseCode}`}
        </button>
        {edited && <button type="button" onClick={() => setEdited(null)}
          className="text-xs font-medium text-coffee-700 underline hover:text-ink">Rebuild text from ticked uploads</button>}
      </div>
    </>}
  </div>;
}

function ReviewedNote({ note: n, busy, onSave, onStatus, onReopen }) {
  const [editing, setEditing] = useState(null);
  const editable = n.status === 'published' || n.status === 'withdrawn';
  const titleId = `reviewed-title-${n.id}`;
  const bodyId = `reviewed-body-${n.id}`;

  async function save() {
    const result = await onSave(editing.title, editing.body);
    if (result.ok) setEditing(null);
  }

  return <li className="px-4 py-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm text-ink">
        {n.course_code} · {n.title}
        <span className="ml-2 rounded-full bg-coffee-100 px-2 py-0.5 text-[10px] font-medium uppercase text-coffee-600">{STATUS_LABEL[n.status] ?? n.status}</span>
      </span>
      <span className="flex flex-wrap gap-3">
        {editable && !editing && <button type="button" disabled={busy} onClick={() => setEditing({ title: n.title, body: n.body })}
          className="text-xs font-medium text-coffee-700 underline hover:text-ink">Edit</button>}
        {n.status === 'published' && <button type="button" disabled={busy} onClick={() => onStatus('withdrawn')}
          className="text-xs font-medium text-coffee-700 underline hover:text-rust">Withdraw</button>}
        {n.status === 'withdrawn' && <button type="button" disabled={busy} onClick={() => onStatus('published')}
          className="text-xs font-medium text-coffee-700 underline hover:text-ink">Republish</button>}
        {(n.status === 'rejected' || n.status === 'withdrawn') && <button type="button" disabled={busy} onClick={onReopen}
          className="text-xs font-medium text-coffee-700 underline hover:text-ink">Back to review queue</button>}
      </span>
    </div>
    {n.source_names && <p className="text-xs text-coffee-600">From {n.source_names}</p>}
    {editing && <div className="mt-3">
      <label htmlFor={titleId} className="mb-1 block text-xs font-medium text-coffee-700">Title</label>
      <input id={titleId} type="text" maxLength={200} value={editing.title}
        onChange={e => setEditing({ ...editing, title: e.target.value })}
        className="mb-3 w-full rounded-lg border border-coffee-300 bg-cream px-3 py-2 text-sm text-ink" />
      <label htmlFor={bodyId} className="mb-1 block text-xs font-medium text-coffee-700">Notes text</label>
      <textarea id={bodyId} rows={10} maxLength={50000} value={editing.body}
        onChange={e => setEditing({ ...editing, body: e.target.value })}
        className="w-full rounded-lg border border-coffee-300 bg-cream px-3 py-2 font-mono text-xs leading-relaxed text-ink" />
      <div className="mt-2 flex gap-3">
        <button type="button" disabled={busy || !editing.title.trim() || !editing.body.trim()} onClick={save}
          className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-cream disabled:opacity-50">Save changes</button>
        <button type="button" onClick={() => setEditing(null)} className="text-xs font-medium text-coffee-700 underline">Cancel</button>
      </div>
    </div>}
  </li>;
}

function Alert({ children }) {
  return (
    <div role="alert" className="mb-6 rounded-xl border border-rust/30 bg-rust/10 px-4 py-3 text-sm text-rust">
      {children}
    </div>
  );
}

function Centered({ children }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-6 py-24 text-center">
      {children}
    </div>
  );
}
