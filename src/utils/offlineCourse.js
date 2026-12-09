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

// The build this page is running. A new release renames every chunk it
// changed, so a course saved under the old build may need files the device does
// not have; the label must then go back to "Save", not keep saying "Saved".
// The entry script's hashed name changes whenever any chunk below it does.
function currentBuild() {
  if (typeof document === 'undefined') return 'unknown';
  return document.querySelector('script[type="module"][src]')?.getAttribute('src') || 'unknown';
}

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

/**
 * The save record for a course on this device, or null when there is none or
 * it was made by a different build: `{ at, build, urls }`.
 */
export function savedRecord(slug) {
  const record = readSaved()[slug];
  if (!record || typeof record !== 'object' || record.build !== currentBuild()) return null;
  return record;
}

/** When this course was last saved on this device (ms), or null. */
export function savedAt(slug) {
  return savedRecord(slug)?.at ?? null;
}

// Every JavaScript chunk this page has loaded or been told to preload: the
// app shell, the course page's own route chunk, the department catalogue, and
// the notes and banks just imported. They are what the course page needs to
// open offline. `import()` alone does not get them cached — a module already
// in the page resolves from memory with no request, so a chunk first loaded
// before the service worker took control would never reach its cache.
function loadedChunkUrls() {
  const urls = new Set();
  const add = (raw) => {
    try {
      const url = new URL(raw, location.href);
      if (url.origin === location.origin && url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js')) {
        urls.add(url.pathname);
      }
    } catch { /* not a URL — e.g. an inline entry; nothing to fetch */ }
  };
  for (const entry of performance.getEntriesByType?.('resource') ?? []) add(entry.name);
  for (const el of document.querySelectorAll('script[src], link[rel="modulepreload"][href]')) {
    add(el.getAttribute('src') || el.getAttribute('href'));
  }
  return [...urls];
}

function fetchOk(path) {
  return fetch(path).then((res) => {
    if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  });
}

// The service worker answers a fetch before it finishes writing the response
// into its cache, so a file can be missing for a moment after its fetch
// resolves. Ask a few times before calling it missing.
async function missingFromCache(urls, { attempts = 5, delayMs = 300 } = {}) {
  if (typeof caches === 'undefined') return urls;
  let missing = urls;
  for (let i = 0; i < attempts && missing.length; i++) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    const found = await Promise.all(missing.map((url) => caches.match(url)));
    missing = missing.filter((_, j) => !found[j]);
  }
  return missing;
}

/**
 * Whether a saved course is still entirely in this device's offline cache.
 * False when it was never saved, was saved by another build, or the browser
 * has since evicted any of its files.
 */
export async function isStillSaved(slug) {
  const record = savedRecord(slug);
  if (!record || !Array.isArray(record.urls)) return false;
  return (await missingFromCache(record.urls, { attempts: 1 })).length === 0;
}

/**
 * Fetch a course's notes, banks, generated bundles, KaTeX if its notes use
 * maths, every figure, and every script the course page runs on, then check
 * that each one is in the service worker's cache. Rejects if any part fails to
 * download or is not cached, so the button never claims a course is saved
 * when part of it is not.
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
  ]);

  // Request every file again, through the service worker, so each lands in
  // its cache however and whenever the page first loaded it.
  const urls = [...loadedChunkUrls(), ...figures];
  await Promise.all(urls.map(fetchOk));

  const missing = await missingFromCache(urls);
  if (missing.length) {
    throw new Error(`Not cached for offline use: ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? ` and ${missing.length - 3} more` : ''}`);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...readSaved(),
      [course.slug]: { at: Date.now(), build: currentBuild(), urls },
    }));
  } catch { /* private mode — the files are cached all the same; only the label resets */ }
  return { figures: figures.length };
}
