import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Lock, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useLecturer } from '../components/useLecturer';
import { getDepartment } from '../data/departments';
import NewOfferingForm from '../components/NewOfferingForm';
import SecondStepGate, { SecondStepDevices } from '../components/SecondStep';
import SchemaHealth from '../components/SchemaHealth';
import MonitoringStatus from '../components/MonitoringStatus';
import CapacityPanel from '../components/CapacityPanel';
import RegNumbers from '../components/RegNumbers';
import ClassNoteReview from '../components/ClassNoteReview';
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
const missingFn = (e) => e?.code === 'PGRST202' || e?.code === '42883';

export default function Admin() {
  const { status, role } = useLecturer();

  if (status === 'loading') {
    return <Centered><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></Centered>;
  }
  if (status === 'error') {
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
  // The console mounts only once the second sign-in step is passed: before
  // that the database answers its functions with nothing.
  return <SecondStepGate><AdminConsole /></SecondStepGate>;
}

function AdminConsole() {
  const [staff, setStaff]         = useState([]);
  const [reps, setReps]           = useState([]);
  const [aides, setAides]         = useState([]);
  const [aidesReady, setAidesReady] = useState(false);
  const [tutors, setTutors]       = useState([]);
  const [tutorsReady, setTutorsReady] = useState(false);
  const [staffError, setStaffError] = useState('');

  const loadStaff = useCallback(async () => {
    const [staffRes, repRes, aideRes, tutorRes] = await Promise.all([
      supabase.rpc('admin_list_staff'),
      supabase.rpc('admin_list_course_reps'),
      supabase.rpc('admin_list_academic_aides'),
      supabase.rpc('admin_list_class_tutors'),
    ]);
    // Handled separately: the staff list feeds the lecturer picker, and must
    // not go blank just because the course-reps function is missing (the
    // frontend can deploy before its migration is run by hand).
    if (!staffRes.error) setStaff(staffRes.data ?? []);
    if (!repRes.error) setReps(repRes.data ?? []);
    // Aides arrive in 20261203050000_academic_aides.sql. Until it is applied
    // the panel says so instead of offering appointments that would fail.
    const aidesMissing = missingFn(aideRes.error);
    if (!aideRes.error) setAides(aideRes.data ?? []);
    setAidesReady(!aideRes.error);
    // Class tutors arrive in 20261218000000_class_tutors.sql; same rule.
    const tutorsMissing = missingFn(tutorRes.error);
    if (!tutorRes.error) setTutors(tutorRes.data ?? []);
    setTutorsReady(!tutorRes.error);
    setStaffError(
      staffRes.error ? 'Could not load the staff list. Please reload.'
        : repRes.error ? 'Could not load course reps. Please reload.'
          : aideRes.error && !aidesMissing ? 'Could not load academic aides. Please reload.'
            : tutorRes.error && !tutorsMissing ? 'Could not load class tutors. Please reload.'
              : '',
    );
  }, []);

  useEffect(() => {
    (async () => { await loadStaff(); })();
  }, [loadStaff]);

  // Most actions touch more than one panel (approving an invite adds a
  // lecturer AND a course link; removing a rep cancels their invites), so any
  // change reloads the staff list and bumps `version`, which the other panels
  // reload on.
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => {
    loadStaff();
    setVersion(v => v + 1);
  }, [loadStaff]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">Admin</p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">Staff and class setup</h1>
        <p className="mt-2 text-coffee-700">
          Make someone a lecturer, create the courses they teach, then assign them. Appoint a
          course rep to invite their class's lecturers, and an academic aide to publish their
          class's notes. Review what they did below.
        </p>
      </header>

      {staffError && <Alert>{staffError}</Alert>}

      <SchemaHealth />
      <SecondStepDevices />
      <MonitoringStatus />
      <CapacityPanel />
      <StaffPanel staff={staff} reps={reps} aides={aidesReady ? aides : null} tutors={tutorsReady ? tutors : null} onChange={changed} />
      <RepsPanel reps={reps} onChange={changed} />
      <AidesPanel aides={aides} ready={aidesReady} onChange={changed} />
      <ClassTutorsPanel tutors={tutors} ready={tutorsReady} onChange={changed} />
      <OfferingsPanel staff={staff} version={version} />
      <RemovalRequests version={version} onChange={changed} />
      <InviteLog version={version} onChange={changed} />
      <RegNumbers />
      <AttendanceChanges />
      <ReportedMaterials />
      <ClassNoteReview asAdmin />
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
        <p className="mt-1 text-xs text-coffee-600">Counted per open 24-hour window. While payments are off, all AI tools count together as AI requests.</p>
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
function StaffPanel({ staff, reps, aides, tutors, onChange }) {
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

  async function makeAide(person) {
    setMessage(null);
    setBusy(true);
    const res = await rpcAction('admin_set_academic_aide', {
      p_user_id: person.id, p_department: person.department, p_level: person.level,
    }, 'Could not appoint the academic aide. Please try again.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  async function makeTutor(person) {
    setMessage(null);
    setBusy(true);
    const res = await rpcAction('admin_set_class_tutor', {
      p_user_id: person.id, p_on: true, p_note: null,
    }, 'Could not approve the class tutor. Please try again.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  // null until the class-tutors migration is applied: no button then.
  // Lecturers and admins can already run classes, so they get none.
  const tutorIds = tutors ? new Set(tutors.map(t => t.id)) : null;
  function tutorButton(person) {
    if (!tutorIds || person.role) return null;
    if (tutorIds.has(person.id)) return <span className="text-xs text-coffee-500">Class tutor</span>;
    return (
      <button type="button" disabled={busy} onClick={() => makeTutor(person)} className="btn-ghost text-xs">
        Make class tutor
      </button>
    );
  }

  const repIds = new Set(reps.map(r => r.id));
  // null until the aides migration is applied: no button then.
  const aideIds = aides ? new Set(aides.map(a => a.id)) : null;

  // Aides, like reps, are scoped to the class on their own profile. A rep can
  // also be an aide; a lecturer or admin cannot (the database refuses it too).
  function aideButton(person) {
    if (!aideIds || person.role || !person.department || person.department === 'general' || !person.level) return null;
    if (aideIds.has(person.id)) return <span className="text-xs text-coffee-500">Academic aide</span>;
    return (
      <button type="button" disabled={busy} onClick={() => makeAide(person)} className="btn-ghost text-xs">
        Make academic aide ({getDepartment(person.department).name} {person.level})
      </button>
    );
  }

  function roleButtons(person) {
    if (person.id === user?.id) return <span className="text-xs text-coffee-500">You</span>;
    if (repIds.has(person.id)) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-coffee-500">Course rep</span>
          {aideButton(person)}
          {tutorButton(person)}
        </div>
      );
    }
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
        {aideButton(person)}
        {tutorButton(person)}
        {person.role && (
          <button type="button" disabled={busy} onClick={() => setConfirmRemove(person.id)} className="btn-ghost text-xs text-rust">Remove role</button>
        )}
      </div>
    );
  }

  return (
    <section className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-ink">Lecturers, course reps and academic aides</h2>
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

// ── Academic aides ─────────────────────────────────────────────────────────
// Same term rules as reps: one department + level for one academic session,
// renewed here. Removing an aide keeps the notes they published; withdraw any
// of them under "Class notes to review".
function AidesPanel({ aides, ready, onChange }) {
  const [busy, setBusy]       = useState(false);
  const [message, setMessage] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  async function run(name, args, failText) {
    setBusy(true);
    setMessage(null);
    setConfirmId(null);
    const res = await rpcAction(name, args, failText);
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  return (
    <section aria-labelledby="aides-heading" className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 id="aides-heading" className="font-display text-xl font-bold text-ink">Academic aides ({aides.length})</h2>
      <p className="mb-4 text-sm text-coffee-700">
        An aide looks after their own class&apos;s notes: what they upload is badged and listed first, and they fix its
        text and publish it as class notes, then edit or withdraw it. They stay a student, with no say over attendance.
        You can review and undo anything they publish.
      </p>
      {!ready && (
        <p className="text-sm text-coffee-700">
          Apply <code>20261203050000_academic_aides.sql</code> in the Supabase SQL editor to appoint academic aides.
        </p>
      )}
      {message && (
        <p role="status" className={`mb-4 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>
      )}
      {ready && (aides.length === 0 ? (
        <p className="text-sm text-coffee-700">No academic aides yet. Search for a student above and choose Make academic aide.</p>
      ) : (
        <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
          {aides.map(a => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{a.full_name || a.email}</p>
                <p className="truncate text-xs text-coffee-500">
                  {getDepartment(a.department).name} · {a.level} · {a.email} · {a.academic_session}
                </p>
                {a.active === false && <span className="text-xs font-medium text-rust">Expired</span>}
              </div>
              {a.active === false && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} className="btn-ghost text-xs"
                    onClick={() => run('admin_renew_academic_aide', { p_user_id: a.id, p_next_level: false }, 'Could not renew the academic aide.')}>
                    Renew (same level)
                  </button>
                  {a.level !== '400L' && (
                    <button type="button" disabled={busy} className="btn-ghost text-xs"
                      onClick={() => run('admin_renew_academic_aide', { p_user_id: a.id, p_next_level: true }, 'Could not renew the academic aide.')}>
                      Renew at {`${Number.parseInt(a.level, 10) + 100}L`}
                    </button>
                  )}
                </div>
              )}
              {confirmId === a.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-coffee-700">Notes they published stay up.</span>
                  <button type="button" disabled={busy} className="btn-primary text-xs"
                    onClick={() => run('admin_set_academic_aide', { p_user_id: a.id, p_department: null, p_level: null }, 'Could not remove the academic aide.')}>
                    Confirm remove
                  </button>
                  <button type="button" onClick={() => setConfirmId(null)} className="btn-ghost text-xs">Cancel</button>
                </div>
              ) : (
                <button type="button" disabled={busy} onClick={() => setConfirmId(a.id)} className="btn-ghost text-xs text-rust">
                  Remove as aide
                </button>
              )}
            </li>
          ))}
        </ul>
      ))}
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

// ── Class tutors ───────────────────────────────────────────────────────────
// People approved to run tutorial classes without being staff: an independent
// tutor, or a senior student running a revision class. It grants only
// /classroom/teach (can_run_classes() in the database), never attendance or
// any lecturer screen. Removing one keeps their classes, but they cannot open
// them until approved again.
function ClassTutorsPanel({ tutors, ready, onChange }) {
  const [busy, setBusy]       = useState(false);
  const [message, setMessage] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  async function remove(tutor) {
    setBusy(true);
    setMessage(null);
    setConfirmId(null);
    const res = await rpcAction('admin_set_class_tutor', {
      p_user_id: tutor.id, p_on: false, p_note: null,
    }, 'Could not remove the class tutor.');
    setBusy(false);
    setMessage(res);
    if (res.ok) onChange();
  }

  return (
    <section aria-labelledby="tutors-heading" className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 id="tutors-heading" className="font-display text-xl font-bold text-ink">Class tutors ({tutors.length})</h2>
      <p className="mb-4 text-sm text-coffee-700">
        A class tutor can run tutorial classes and watch their own class board, and nothing else: no attendance,
        no lecturer screens. Students see what the tutor can see before they join.
      </p>
      {!ready && (
        <p className="text-sm text-coffee-700">
          Apply <code>20261218000000_class_tutors.sql</code> in the Supabase SQL editor to approve class tutors.
        </p>
      )}
      {message && (
        <p role="status" className={`mb-4 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>
      )}
      {ready && (tutors.length === 0 ? (
        <p className="text-sm text-coffee-700">No class tutors yet. Search for someone above and choose Make class tutor.</p>
      ) : (
        <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
          {tutors.map(t => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{t.full_name || t.email}</p>
                <p className="truncate text-xs text-coffee-500">
                  {t.email} · {t.open_classes === 1 ? '1 open class' : `${t.open_classes ?? 0} open classes`}
                </p>
              </div>
              {confirmId === t.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-coffee-700">Their classes stay, but they cannot open them.</span>
                  <button type="button" disabled={busy} className="btn-primary text-xs" onClick={() => remove(t)}>
                    Confirm remove
                  </button>
                  <button type="button" onClick={() => setConfirmId(null)} className="btn-ghost text-xs">Cancel</button>
                </div>
              ) : (
                <button type="button" disabled={busy} onClick={() => setConfirmId(t.id)} className="btn-ghost text-xs text-rust">
                  Remove as tutor
                </button>
              )}
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
}
