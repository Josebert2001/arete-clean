import { useEffect, useState } from 'react';
import { NotebookPen, ChevronDown } from 'lucide-react';
import { supabase, isConfigured } from '../lib/supabase';

/**
 * Published class notes for one course: an academic aide's upload (often OCR'd
 * from a photo or scan) that the aide or an admin corrected and published on
 * /aide or /admin (earlier ones came from course reps). Read from
 * the class_notes_published view (migrations 20261203010000_class_notes.sql and
 * 20261203020000_class_notes_editing.sql). One note may merge several uploads —
 * the pages of one lecture — and disappears if any of them is hidden or deleted.
 *
 * Deliberately separate from <LectureNotes>: those are transcribed from the
 * lecturer's workbook and ship in the bundle; these come from a classmate and
 * are labelled that way. Renders nothing when a course has none, and also when
 * the migration has not been applied yet — the view simply does not exist then.
 *
 * `department` is the course's materials pool (materialsDepartmentFor), so a
 * shared foundation course shows the same notes to every department.
 */
const MISSING_VIEW = new Set(['PGRST205', '42P01']);

export default function ClassNotes({ courseSlug, department }) {
  // Tagged with the course it was loaded for, so moving to another course
  // never shows the previous course's notes while the new ones load.
  const key = `${courseSlug}|${department}`;
  const [loaded, setLoaded] = useState({ key: null, status: 'loading', notes: [] });
  const state = loaded.key === key ? loaded : { status: 'loading', notes: [] };

  useEffect(() => {
    if (!isConfigured) return undefined;
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('class_notes_published')
          .select('id, title, body, published_at')
          .eq('course_slug', courseSlug)
          .eq('department', department)
          .order('published_at', { ascending: false });
        if (!active) return;
        if (error) {
          setLoaded({ key, status: MISSING_VIEW.has(error.code) ? 'unavailable' : 'error', notes: [] });
          return;
        }
        setLoaded({ key, status: 'ready', notes: data ?? [] });
      } catch {
        if (active) setLoaded({ key, status: 'error', notes: [] });
      }
    })();
    return () => { active = false; };
  }, [key, courseSlug, department]);

  if (state.status === 'error') {
    return <p role="status" className="mb-8 text-sm text-rust">Could not load the class notes for this course. Check your connection and reload.</p>;
  }
  if (state.status !== 'ready' || state.notes.length === 0) return null;

  return (
    <section aria-labelledby="class-notes-heading" className="mb-8 rounded-2xl border border-coffee-200 bg-paper p-6 sm:p-8">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-moss/10">
          <NotebookPen size={16} className="text-moss" aria-hidden="true" />
        </div>
        <div>
          <h2 id="class-notes-heading" className="font-display text-xl font-bold text-ink">Class notes</h2>
          <p className="mt-1 text-xs leading-relaxed text-coffee-600">
            Shared by your class and checked for readability by its academic aide or an Areté admin before publishing.
            They are not the lecturer&apos;s own notes, and no lecturer has checked them, so compare with your lectures.
          </p>
        </div>
      </div>
      <div className="space-y-3">
        {state.notes.map((note) => (
          <details key={note.id} className="group rounded-xl border border-coffee-200 bg-cream">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
              <span>
                <span className="block text-sm font-semibold text-ink">{note.title}</span>
                <span className="font-mono text-[11px] text-coffee-500">Published {formatDate(note.published_at)}</span>
              </span>
              <ChevronDown size={16} className="shrink-0 text-coffee-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-3 border-t border-coffee-200 px-4 py-4">
              {paragraphs(note.body).map((para, i) => (
                <p key={i} className="whitespace-pre-line text-reading-sm text-coffee-800">{para}</p>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

// Plain text only — never rendered as HTML or markdown. Blank lines separate
// paragraphs; single line breaks inside one are kept by whitespace-pre-line.
function paragraphs(body) {
  return String(body ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
