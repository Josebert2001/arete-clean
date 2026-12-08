import { useState } from 'react';
import { Download, CheckCircle2, Loader2, AlertTriangle } from 'lucide-react';
import { canSaveOffline, saveCourseOffline, savedAt } from '../utils/offlineCourse';

// One quiet line at the foot of a course page. The app no longer precaches
// course content (see vite.config.js), so a student about to lose data —
// hostel WiFi off, data bundle running out before a paper — saves the courses
// they need here. Hidden where no service worker controls the page, because
// there it would only pretend to save. Keyed by course slug by its parent.
export default function SaveOfflineButton({ course }) {
  const [state, setState] = useState(() => (savedAt(course.slug) ? 'saved' : 'idle'));
  const [figures, setFigures] = useState(null);

  if (!canSaveOffline()) return null;

  const save = () => {
    setState('saving');
    saveCourseOffline(course).then(
      (result) => { setFigures(result.figures); setState('saved'); },
      () => setState('error'),
    );
  };

  const link = 'underline underline-offset-2 hover:text-ink disabled:opacity-50';

  return (
    <p role="status" aria-live="polite" className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-coffee-600">
      {state === 'idle' && (
        <button type="button" onClick={save} className={`inline-flex items-center gap-1.5 ${link}`}>
          <Download size={14} aria-hidden="true" /> Save this course for offline use
        </button>
      )}
      {state === 'saving' && (
        <span className="inline-flex items-center gap-1.5">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Saving {course.code} to this device…
        </span>
      )}
      {state === 'saved' && (
        <>
          <span className="inline-flex items-center gap-1.5 text-moss">
            <CheckCircle2 size={14} aria-hidden="true" />
            Saved on this device{figures ? ` · notes, questions and ${figures} ${figures === 1 ? 'figure' : 'figures'}` : ''}
          </span>
          {/* A new release renames the files, so an old save can go stale. */}
          <button type="button" onClick={save} className={link}>Save again</button>
        </>
      )}
      {state === 'error' && (
        <>
          <span className="inline-flex items-center gap-1.5 text-rust">
            <AlertTriangle size={14} aria-hidden="true" /> Couldn&apos;t save it all — check your connection.
          </span>
          <button type="button" onClick={save} className={link}>Try again</button>
        </>
      )}
    </p>
  );
}
