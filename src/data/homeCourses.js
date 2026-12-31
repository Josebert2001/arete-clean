import { NOTE_TOPIC_COUNTS } from './lectureNotes/index.js';
import { BANK_COUNTS } from './lectureNotes/bankCounts.js';

// "Ready to study now" on the home page: a few courses that have both
// lecture notes and practice questions, shared courses first because students
// of every department take them.
//
// Written out here rather than read from a catalogue, which would put a whole
// department's course file into the home page. homeCourses.test.js fails if a
// line stops matching the catalogue, and the counts come from the generated
// registries, so the page cannot promise more than a course holds.
const PICKS = [
  { slug: 'cos-121', code: 'COS 121', title: 'Problem Solving', notesKey: 'cos121', quizKey: 'cos121' },
  { slug: 'ent-221', code: 'ENT 221', title: 'Entrepreneurship and Innovation', notesKey: 'ent221', quizKey: 'ent221' },
  { slug: 'cos-221', code: 'COS 221', title: 'Computer Programming II', notesKey: 'cos221', examPrepKey: 'cos221' },
  { slug: 'ins-224', code: 'INS 224', title: 'Systems Analysis and Design', notesKey: 'ins224', examPrepKey: 'ins224' },
  { slug: 'cyb-224', code: 'CYB 224', title: 'Information and Big Data Security', notesKey: 'cyb224', quizKey: 'cyb224', examPrepKey: 'cyb224' },
  { slug: 'gst-121', code: 'GST 121', title: 'Nigerian Peoples and Culture', notesKey: 'gst121', quizKey: 'gst121' },
];

export const HOME_COURSES = PICKS.map((course) => ({
  ...course,
  topics: NOTE_TOPIC_COUNTS[course.notesKey] ?? 0,
  questions: (BANK_COUNTS.quiz[course.quizKey] ?? 0) + (BANK_COUNTS.examPrep[course.examPrepKey]?.total ?? 0),
}));
