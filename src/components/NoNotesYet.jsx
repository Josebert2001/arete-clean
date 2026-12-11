import { FileText, Bot, CheckCircle2, Hand } from 'lucide-react';
import { useProgress } from './useProgress';

// Requests sync as their own user_progress row (no migration), one entry per
// course slug in `completedModules`. To see which course to transcribe next:
//
//   SELECT slug, count(*) FROM user_progress,
//     jsonb_array_elements_text(progress->'completedModules') AS slug
//   WHERE storage_key = 'notes-requests-v1' GROUP BY 1 ORDER BY 2 DESC;
//
// The tutor ignores this row: it reads only the track keys it knows.
export const NOTES_REQUESTS_KEY = 'notes-requests-v1';

// Shown at the top of a course that has no lecture notes on Areté, which is
// most of them. Without it, a student opened the course, found an outline, and
// could not tell whether the notes were missing, hidden or still loading.
// Says so plainly, then what they can do now.
export default function NoNotesYet({ course, onAskTutor }) {
  const { isComplete, markComplete } = useProgress(NOTES_REQUESTS_KEY);
  const asked = isComplete(course.slug);

  return (
    <section
      aria-labelledby="no-notes-heading"
      className="mb-6 rounded-xl border border-coffee-200 bg-coffee-50 p-4 sm:p-5"
    >
      <h2 id="no-notes-heading" className="flex items-center gap-2 font-display font-bold text-ink">
        <FileText size={16} aria-hidden="true" className="text-coffee-600" />
        No lecture notes for {course.code} on Areté yet
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-coffee-700">
        The outline below shows what the course covers. Ask the AI tutor about any topic in it.
        Class notes shared by your class&apos;s academic aide also appear on this page.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {onAskTutor && (
          <button type="button" onClick={onAskTutor} className="btn-primary text-sm inline-flex items-center gap-1.5">
            <Bot size={14} aria-hidden="true" /> Ask the tutor
          </button>
        )}
        {asked ? (
          <span role="status" className="inline-flex items-center gap-1.5 text-sm text-moss">
            <CheckCircle2 size={14} aria-hidden="true" /> Noted — you asked for these notes
          </span>
        ) : (
          <button
            type="button"
            onClick={() => markComplete(course.slug)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-coffee-300 px-3.5 py-2 text-sm font-medium text-coffee-700 transition-colors hover:border-ink hover:text-ink"
          >
            <Hand size={14} aria-hidden="true" /> I need these notes
          </button>
        )}
      </div>
    </section>
  );
}
