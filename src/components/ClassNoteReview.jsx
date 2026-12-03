import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { rpcAction } from '../utils/rpcAction';

// Academic aides' uploads (often OCR'd photos and scans) — and course reps',
// from before aides took over the notes — waiting to become class notes,
// grouped by course so the pages of one lecture can be published as one note.
// Below the queue, every reviewed note can be edited, withdrawn, republished,
// or sent back to the queue.
//
// Used on /admin (`asAdmin`: every course, plus who made each decision) and on
// /aide (an aide's own courses only). The database decides the scope: the same
// functions answer both, filtered by can_curate_class_notes()
// (20261203050000_academic_aides.sql). Needs migrations 20261203010000 and
// 20261203020000; hidden before the first, and says so before the second.
//
// Open reports (class_material_reports, 20261203060000) are shown where they
// matter: on the waiting upload, on the note a reported file feeds, and — on
// /aide only, since /admin has its own Reported materials panel — a short list
// of the other reported files in the aide's courses. Reporters and their
// free-text details are never shown here, and only an admin hides or removes
// a file. Optional: without the migration the panel simply shows no reports.
const missingFn = (e) => e?.code === 'PGRST202' || e?.code === '42883';
const stripExt = (name) => String(name ?? '').replace(/\.[a-z0-9]+$/i, '');
const STATUS_LABEL = { published: 'Published', withdrawn: 'Withdrawn', rejected: 'Rejected' };
const REASON_LABEL = {
  wrong: 'wrong or misleading', offensive: 'offensive', copyright: 'copyright',
  personal_info: 'personal information', spam: 'spam', other: 'other',
};
const reasonText = (reasons) => String(reasons ?? '').split(', ').filter(Boolean)
  .map((r) => REASON_LABEL[r] ?? r).join(', ');
const reportCount = (n) => `${n} report${Number(n) === 1 ? '' : 's'}`;

export default function ClassNoteReview({ asAdmin = false }) {
  const [candidates, setCandidates] = useState([]);
  const [notes, setNotes] = useState([]);
  const [reviewers, setReviewers] = useState(() => new Map());
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [candRes, notesRes, reportRes] = await Promise.all([
      supabase.rpc('admin_class_note_candidates'),
      supabase.rpc('admin_class_notes_overview'),
      supabase.rpc('class_material_reports'),
    ]);
    if (missingFn(candRes.error)) { setStatus('missing'); return; }
    if (missingFn(notesRes.error)) { setStatus('upgrade'); return; }
    if (candRes.error || notesRes.error) { setStatus('error'); return; }
    setCandidates(candRes.data ?? []);
    setNotes(notesRes.data ?? []);
    // Reports are extra context, never a reason to hide the queue itself.
    setReports(reportRes.error ? [] : reportRes.data ?? []);
    setStatus('ready');
    if (asAdmin) {
      // Who made the last decision on each note, so an admin can find an
      // aide's work to check or undo. Optional: missing until 20261203050000.
      const who = await supabase.rpc('admin_class_note_reviewers');
      setReviewers(new Map(who.error ? [] : (who.data ?? []).map((r) => [r.id, r])));
    }
  }, [asAdmin]);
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

  // Reports keyed by upload, and gathered per note (a note may merge several
  // reported uploads).
  const { byMaterial, byNote, loose } = useMemo(() => {
    const material = new Map(reports.map((r) => [r.material_id, r]));
    const note = new Map();
    for (const r of reports) {
      if (!r.note_id) continue;
      if (!note.has(r.note_id)) note.set(r.note_id, []);
      note.get(r.note_id).push(r);
    }
    const waiting = new Set(candidates.map((c) => c.material_id));
    return {
      byMaterial: material,
      byNote: note,
      loose: reports.filter((r) => !r.note_id && !waiting.has(r.material_id)),
    };
  }, [reports, candidates]);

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
      {asAdmin
        ? 'Uploads with readable text from academic aides (and earlier, course reps), grouped by course. Aides publish their own class\'s notes; you can review any course, and edit, withdraw or send back anything an aide published.'
        : 'Uploads with readable text from you and any other academic aide of your class, grouped by course.'}
      {' '}Tick the uploads that belong together (the pages of one lecture), fix any OCR mistakes, and publish them as one
      note. Students see that the class shared them and an aide or admin checked them, not that a lecturer did.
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
        {groups.map(g => <CandidateGroup key={g.key} group={g} busy={busy} reports={byMaterial}
          onPublish={(ids, title, body) => act('admin_publish_class_note', { p_material_ids: ids, p_title: title, p_body: body }, 'Could not publish these notes.')}
          onReject={(c) => act('admin_reject_class_note_candidate', { p_material_id: c.material_id }, 'Could not reject this upload.')} />)}
      </div>)}
    {status === 'ready' && notes.length > 0 && <>
      <h3 className="mb-2 mt-6 text-sm font-semibold text-ink">Reviewed ({notes.length})</h3>
      <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
        {notes.map(n => <ReviewedNote key={n.id} note={n} busy={busy} reviewer={reviewers.get(n.id)} reports={byNote.get(n.id)}
          onSave={(title, body) => act('admin_edit_class_note', { p_id: n.id, p_title: title, p_body: body }, 'Could not save these changes.')}
          onStatus={(next) => act('admin_set_class_note_status', { p_id: n.id, p_status: next }, 'Could not change these notes.')}
          onReopen={() => act('admin_reopen_class_note', { p_id: n.id }, 'Could not send these notes back to the queue.')} />)}
      </ul>
    </>}
    {status === 'ready' && !asAdmin && loose.length > 0 && <>
      <h3 className="mb-1 mt-6 text-sm font-semibold text-ink">Other reported files in your courses ({loose.length})</h3>
      <p className="mb-2 text-xs text-coffee-600">
        Not part of any class note. An admin decides whether to hide or remove these; three reports hide a file
        automatically until then.
      </p>
      <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
        {loose.map(r => <li key={r.material_id} className="px-4 py-2 text-xs text-coffee-700">
          <span className="font-medium text-ink">{r.course_code} · {r.display_name}</span>
          {' · '}{reportCount(r.report_count)}: {reasonText(r.reasons)}
          {r.moderation_status === 'hidden' && ' · hidden from students'}
        </li>)}
      </ul>
    </>}
  </section>;
}

// One course's waiting uploads and a single editor for the note made from the
// ticked ones. The text is rebuilt from the ticked uploads until the admin edits
// it; after that a button rebuilds it on request, so edits are never lost to a
// stray tick.
function CandidateGroup({ group, busy, reports, onPublish, onReject }) {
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
            {reports.has(c.material_id) && <span className="mt-0.5 block font-medium text-rust">
              Reported by students ({reportCount(reports.get(c.material_id).report_count)}: {reasonText(reports.get(c.material_id).reasons)}). Check it before publishing.
            </span>}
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

function ReviewedNote({ note: n, busy, reviewer, reports, onSave, onStatus, onReopen }) {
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
    {reports?.length > 0 && n.status !== 'rejected' && <NoteReports reports={reports} published={n.status === 'published'} />}
    {reviewer && <p className="text-xs text-coffee-600">
      Last changed by {reviewer.reviewer_name}{reviewer.reviewer_is_aide ? ' (academic aide)' : ''}
    </p>}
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

// What students reported about a note's source files, and what it means for
// the note: a hidden source already keeps the note from students.
function NoteReports({ reports, published }) {
  const hidden = reports.some((r) => r.moderation_status === 'hidden');
  const total = reports.reduce((sum, r) => sum + Number(r.report_count), 0);
  const reasons = reasonText([...new Set(reports.flatMap((r) => String(r.reasons ?? '').split(', ')))].join(', '));
  return <p role="note" className="mt-1 text-xs font-medium text-rust">
    Students reported {reports.length === 1 ? 'a source file' : `${reports.length} source files`} ({reportCount(total)}: {reasons}).
    {' '}{hidden
      ? 'It is hidden while an admin checks it, so students cannot see this note.'
      : published ? 'Fix the text, or withdraw the note until it is checked.' : 'Fix the text before republishing.'}
  </p>;
}
