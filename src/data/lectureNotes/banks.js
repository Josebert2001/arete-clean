// ─── Question banks, loaded only when a student practises ─────────────────────
// The MCQ (`quiz`) and written (`examPrep`) banks are ~1.7 MB of source between
// them. They used to be imported straight into courses.js and
// dataScienceCourses.js, so every course page — and every student who only
// came to read the notes — downloaded every bank in the department. Now a
// course names its banks by key (`quizKey`, `examPrepKey`), each bank is its own
// chunk, and the numbers a page shows before Practice is opened (tab badges,
// "Practise · 4 questions" at the end of a topic, the public "what's inside"
// list) come from BANK_COUNTS, which needs no download.
//
// A course may still carry an inline `quiz` / `examPrep` array (test fixtures
// do); every helper here prefers it, so those keep working unchanged.

import { BANK_COUNTS } from './bankCounts.js';

export { BANK_COUNTS };

export const bankLoaders = {
  quiz: {
    cos121: () => import('./cos121Quiz.js').then((m) => m.cos121Quiz),
    cyb121: () => import('./cyb121Quiz.js').then((m) => m.cyb121Quiz),
    cyb123: () => import('./cyb123Quiz.js').then((m) => m.cyb123Quiz),
    cyb211: () => import('./cyb211Quiz.js').then((m) => m.cyb211Quiz),
    cyb213: () => import('./cyb213Quiz.js').then((m) => m.cyb213Quiz),
    cyb221: () => import('./cyb221Quiz.js').then((m) => m.cyb221Quiz),
    cyb222: () => import('./cyb222Quiz.js').then((m) => m.cyb222Quiz),
    cyb224: () => import('./cyb224Quiz.js').then((m) => m.cyb224Quiz),
    cyb313: () => import('./cyb313Quiz.js').then((m) => m.cyb313Quiz),
    ent221: () => import('./ent221Quiz.js').then((m) => m.ent221Quiz),
    gst121: () => import('./gst121Quiz.js').then((m) => m.gst121Quiz),
    sen211: () => import('./sen211Quiz.js').then((m) => m.sen211Quiz),
    uuyCyb222: () => import('./uuyCyb222Quiz.js').then((m) => m.uuyCyb222Quiz),
    uuyCyb314: () => import('./uuyCyb314Quiz.js').then((m) => m.uuyCyb314Quiz),
  },
  examPrep: {
    cos221: () => import('./cos221ExamPrep.js').then((m) => m.cos221ExamPrep),
    cyb122: () => import('./cyb122ExamPrep.js').then((m) => m.cyb122ExamPrep),
    cyb221: () => import('./cyb221ExamPrep.js').then((m) => m.cyb221ExamPrep),
    cyb222: () => import('./cyb222ExamPrep.js').then((m) => m.cyb222ExamPrep),
    cyb224: () => import('./cyb224ExamPrep.js').then((m) => m.cyb224ExamPrep),
    cybInnovation: () => import('./cybInnovationExamPrep.js').then((m) => m.cybInnovationExamPrep),
    ins224: () => import('./ins224ExamPrep.js').then((m) => m.ins224ExamPrep),
  },
};

export const BANK_KINDS = ['quiz', 'examPrep'];

const KEY_FIELD = { quiz: 'quizKey', examPrep: 'examPrepKey' };

/** The key a course names its bank of this kind by, or null. */
export function bankKeyOf(course, kind) {
  return course?.[KEY_FIELD[kind]] ?? null;
}

/**
 * The lecture-note topic a written question was set on, read from the
 * `source` every examPrep question carries. Banks name the unit four ways —
 * "Topic 3 · …" (CYB 224, INS 224, CYB 221, UUY-CYB 222), "Module 10 · …"
 * (COS 221), "Group 7 — …" (CYB 222) and "§12" (UUY-CYB 122) — and in each the
 * number is the note file's own `topic.number`. Returns that number as a
 * string (topic numbers are strings in the note files), or null.
 */
const SOURCE_TOPIC = /^(?:Topic|Module|Group|§)\s*(\d+)(?!\d)/;
export function practiceTopicOf(source) {
  const m = SOURCE_TOPIC.exec(String(source ?? ''));
  return m ? String(Number(m[1])) : null;
}

/** How many questions a course's bank of this kind holds, without loading it. */
export function bankCount(course, kind) {
  if (Array.isArray(course?.[kind])) return course[kind].length;
  const key = bankKeyOf(course, kind);
  if (!key) return 0;
  const entry = BANK_COUNTS[kind]?.[key];
  return (typeof entry === 'number' ? entry : entry?.total) ?? 0;
}

export const quizCount = (course) => bankCount(course, 'quiz');
export const examPrepCount = (course) => bankCount(course, 'examPrep');

/**
 * Written questions set on one lecture-note topic, without loading the bank.
 * `topicNumber` is the note's `topic.number`.
 */
export function practiceCountForTopic(course, topicNumber) {
  const n = String(topicNumber);
  if (Array.isArray(course?.examPrep)) {
    return course.examPrep.filter((q) => practiceTopicOf(q.source) === n).length;
  }
  const key = bankKeyOf(course, 'examPrep');
  return (key && BANK_COUNTS.examPrep?.[key]?.byTopic?.[n]) || 0;
}

/** Load one bank. Resolves to [] for a course without one. */
export async function loadBank(course, kind) {
  if (Array.isArray(course?.[kind])) return course[kind];
  const key = bankKeyOf(course, kind);
  const load = key ? bankLoaders[kind]?.[key] : null;
  if (!load) return [];
  return (await load()) ?? [];
}

/**
 * A copy of the course with its banks attached as `quiz` / `examPrep` arrays —
 * the shape the components and the build scripts were written against. Only
 * the kinds asked for are loaded. A course with none of them is returned as is.
 */
export async function withBanks(course, kinds = BANK_KINDS) {
  const wanted = kinds.filter((kind) => bankKeyOf(course, kind));
  if (!wanted.length) return course;
  const loaded = await Promise.all(wanted.map((kind) => loadBank(course, kind)));
  const out = { ...course };
  wanted.forEach((kind, i) => { if (loaded[i].length) out[kind] = loaded[i]; });
  return out;
}

/** withBanks over a whole list (build scripts, the review page). */
export function attachBanks(courses = [], kinds = BANK_KINDS) {
  return Promise.all(courses.map((course) => withBanks(course, kinds)));
}
