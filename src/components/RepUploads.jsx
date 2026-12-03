import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

const missingFn = (e) => e?.code === 'PGRST202' || e?.code === '42883';

// What happened to each upload, in the rep's words. The file itself stays on
// the course page in every case except "hidden".
const STATUS = {
  waiting:   { label: 'Waiting for review', cls: 'bg-coffee-100 text-coffee-700',
    text: () => 'An admin will check the text and publish it as class notes.' },
  published: { label: 'Published', cls: 'bg-moss/15 text-moss',
    text: (u) => `Students can read it in “${u.note_title}” on the ${u.course_code} page.` },
  paused:    { label: 'Paused', cls: 'bg-ember/15 text-ember',
    text: (u) => `Published in “${u.note_title}”, but hidden while a report on one of its uploads is checked.` },
  withdrawn: { label: 'Withdrawn', cls: 'bg-ember/15 text-ember',
    text: (u) => `“${u.note_title}” was published, and an admin has taken it down for now.` },
  not_used:  { label: 'Not used', cls: 'bg-coffee-100 text-coffee-700',
    text: () => 'Reviewed and not published as class notes. The file is still shared on the course page.' },
  no_text:   { label: 'No readable text', cls: 'bg-rust/10 text-rust',
    text: () => 'No text could be read from this file, so it cannot become class notes. A sharper, well-lit photo usually works. The file is still shared on the course page.' },
  hidden:    { label: 'Hidden after a report', cls: 'bg-rust/10 text-rust',
    text: () => 'Someone reported this file, and it is hidden while the admin checks it.' },
};

/**
 * "Your shared notes" on /rep: the signed-in rep's own uploads and what the
 * class-notes review made of each (my_rep_uploads, migration 20261203040000).
 * Renders nothing until that migration is applied.
 */
export default function RepUploads() {
  const [state, setState] = useState({ status: 'loading', uploads: [] });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase.rpc('my_rep_uploads');
        if (!active) return;
        if (missingFn(error)) { setState({ status: 'unavailable', uploads: [] }); return; }
        if (error) { setState({ status: 'error', uploads: [] }); return; }
        setState({ status: 'ready', uploads: data ?? [] });
      } catch {
        if (active) setState({ status: 'error', uploads: [] });
      }
    })();
    return () => { active = false; };
  }, []);

  if (state.status === 'unavailable') return null;

  const waiting = state.uploads.filter((u) => u.status === 'waiting').length;

  return (
    <section aria-labelledby="rep-uploads-heading" className="mt-10">
      <h2 id="rep-uploads-heading" className="font-display text-xl font-bold text-ink">Your shared notes</h2>
      <p className="mb-3 mt-1 text-sm text-coffee-700">
        Notes you upload on a course page as course rep are checked by an admin and can be published as class notes for
        everyone on that course.
        {waiting > 0 && ` ${waiting} ${waiting === 1 ? 'is' : 'are'} waiting for review.`}
      </p>
      {state.status === 'loading' && <Loader2 className="h-5 w-5 animate-spin text-coffee-500" />}
      {state.status === 'error' && <p role="status" className="text-sm text-rust">Could not load your shared notes. Please reload the page.</p>}
      {state.status === 'ready' && state.uploads.length === 0 && (
        <p className="text-sm text-coffee-700">
          Nothing yet. Open one of your class&apos;s courses, go to <em>About this course</em>, and share a photo or file of
          your notes. It will show here with its review status.
        </p>
      )}
      {state.status === 'ready' && state.uploads.length > 0 && (
        <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
          {state.uploads.map((u) => {
            const s = STATUS[u.status] ?? { label: u.status, cls: 'bg-coffee-100 text-coffee-700', text: () => '' };
            return (
              <li key={u.material_id} className="px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-ink">
                    <span className="font-medium">{u.display_name}</span>
                    {' · '}
                    <Link to={`/courses/${u.course_slug}`} className="underline hover:text-ember">{u.course_code}</Link>
                    <span className="text-xs text-coffee-500"> · {formatDate(u.uploaded_at)}</span>
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${s.cls}`}>{s.label}</span>
                </div>
                <p className="mt-1 text-xs text-coffee-700">{s.text(u)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
