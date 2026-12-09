import { useEffect, useState } from 'react';
import * as Sentry from '@sentry/react';
import { Download, CheckCircle2, Loader2, AlertTriangle } from 'lucide-react';
import { canSaveOffline, isStillSaved, saveCourseOffline, savedRecord } from '../utils/offlineCourse';

// One quiet line at the foot of a course page. The app no longer precaches
// course content (see vite.config.js), so a student about to lose data —
// hostel WiFi off, data bundle running out before a paper — saves the courses
// they need here. Hidden where no service worker controls the page, because
// there it would only pretend to save. Keyed by course slug by its parent.
export default function SaveOfflineButton({ course }) {
  const [state, setState] = useState(() => (savedRecord(course.slug) ? 'saved' : 'idle'));
  const [figures, setFigures] = useState(null);

  // "Saved" is a claim about the cache, not about the click: the browser can
  // evict files to free space, and a new release renames them. Check the
  // cache itself each time the page opens, and offer to save again if any
  // file has gone.
  useEffect(() => {
    if (!canSaveOffline() || !savedRecord(course.slug)) return undefined;
    let cancelled = false;
    isStillSaved(course.slug).then(
      (ok) => { if (!cancelled && !ok) setState((s) => (s === 'saved' ? 'idle' : s)); },
      () => { if (!cancelled) setState((s) => (s === 'saved' ? 'idle' : s)); },
    );
    return () => { cancelled = true; };
  }, [course.slug]);

  if (!canSaveOffline()) return null;

  const save = () => {
    setState('saving');
    saveCourseOffline(course).then(
      (result) => { setFigures(result.figures); setState('saved'); },
      (error) => {
        Sentry.captureException(error, { tags: { feature: 'save-offline' }, extra: { slug: course.slug } });
        setState('error');
      },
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
