// "Save this course for offline": fetch everything one course needs, so the
// service worker caches it, before the student is somewhere without data.
//
// Nothing is stored by this module itself. The precache holds only the app
// shell (vite.config.js); course content — notes, question banks, generated
// walkthroughs and simplifications, KaTeX, figures — is cached by the service
// worker's runtime rules the first time it is fetched. Opening each part
// online does that piecemeal; this fetches the whole set at once.
//
// It therefore only means something while a service worker controls the page,
// which is why canSaveOffline() gates the button.

import { loadNotesFor } from '../data/lectureNotes/index.js';
import { loadBank } from '../data/lectureNotes/banks.js';
import { explainedKeyFor, loadExplained } from '../data/lectureNotes/explained';
import { loadSimplified } from '../data/lectureNotes/simplified';
import { loadKatex } from './katexLoader';

const STORAGE_KEY = 'arete-offline-courses';

export function canSaveOffline() {
  return typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller);
}

/**
 * Every figure path in a piece of course data. Note files build their image
 * paths from constants (`${IMG}/fig.png`), so the paths are only knowable from
 * the loaded data, not by reading the source — hence a walk over values.
 */
export function figurePathsIn(data) {
  const found = new Set();
  const walk = (value) => {
    if (typeof value === 'string') {
      if (value.startsWith('/lecture-notes/')) found.add(value);
    } else if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(walk);
    }
  };
  walk(data);
  return [...found];
}

// Same test MathText applies before it loads KaTeX: a $…$ span somewhere.
export function needsMaths(data) {
  return /\$[^$\n]+\$/.test(JSON.stringify(data ?? ''));
}

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

/** When this course was last saved on this device (ms), or null. */
export function savedAt(slug) {
  return readSaved()[slug] ?? null;
}

/**
 * Fetch a course's notes, banks, generated bundles, KaTeX if its notes use
 * maths, and every figure. Rejects if any required part fails to download, so
 * the button never claims a course is saved when part of it is not.
 *
 * @returns {Promise<{ figures: number }>}
 */
export async function saveCourseOffline(course) {
  const key = explainedKeyFor(course);
  const [topics, quiz, examPrep] = await Promise.all([
    loadNotesFor(course),
    loadBank(course, 'quiz'),
    loadBank(course, 'examPrep'),
  ]);
  const figures = figurePathsIn([topics, examPrep]);

  await Promise.all([
    // Both resolve to null when a course has no generated bundle; a missing
    // bundle is normal, and the page falls back to the live API for it.
    loadExplained(key),
    loadSimplified(key),
    needsMaths([topics, quiz, examPrep]) ? loadKatex() : null,
    ...figures.map((path) => fetch(path).then((res) => {
      if (!res.ok) throw new Error(`Figure ${path} answered ${res.status}`);
    })),
  ]);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readSaved(), [course.slug]: Date.now() }));
  } catch { /* private mode — the files are cached all the same; only the label resets */ }
  return { figures: figures.length };
}
