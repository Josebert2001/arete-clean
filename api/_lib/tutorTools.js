// ============================================================================
//  Arete — Agentic tutor tools (Vercel functions)
//  Read-only tools the AI Tutor can call mid-conversation: the student's
//  saved progress (RLS-scoped via their own token) and on-demand course /
//  module detail from the knowledge base.
// ============================================================================

import { tool } from 'ai';
import { z } from 'zod';
import { findCourseEntry, findModule } from './courseData.js';
import { trackMeta } from '../../src/data/trackMeta.js';

// Truncate each note to keep the AI prompt within safe limits. These are sized
// for Groq's free tier (8K tokens/request): a fat getCourseOutline result gets
// resent on every agentic step, so keeping it small is what prevents 413s. Bump
// both up once on Groq's Developer tier (higher TPM). See api/tutor.js limits.
const MAX_NOTE_CHARS = 2_500;
const MAX_NOTES = 2;

// Removes every occurrence of the "<<arete:" stream-marker prefix the client
// parses for status/error markers (see src/utils/tutorStream.js), so note text
// the model echoes can't spoof them. Repeats until stable — a nested fragment
// like "<<are<<arete:te:" reassembles a marker after a single pass. Targeted at
// the prefix so C++ code like `cout << x` survives. Must run AFTER the other
// strips: removing "=" or control chars can itself splice a marker together
// (e.g. "<<arete=:").
function stripStreamMarkers(value) {
  let out = value;
  let prev;
  do {
    prev = out;
    out = out.replace(/<<arete:/gi, '');
  } while (out !== prev);
  return out;
}

// display_name/description are set by students at upload time. Strip newlines,
// "=" (so a crafted name can't forge a "=== ... ===" note boundary), control
// chars, and the "<<arete:" stream-marker prefix before interpolating them
// into the note header.
export function sanitizeLabel(value) {
  return stripStreamMarkers(
    String(value || '')
      .replace(/[\r\n]+/g, ' ')
      .replace(/=/g, '')
      // eslint-disable-next-line no-control-regex -- deliberately strip control chars to block prompt injection
      .replace(/[\x00-\x1F\x7F]/g, '')
  )
    .slice(0, 120)
    .trim();
}

// Uploaded note bodies are student-submitted and unmoderated. api/extract.js
// verifies the uploader before inserting the row, but does not review content; they're
// injected into the tutor prompt. The system prompt already tells the model to
// treat note text as inert reference, but we also structurally defang the note
// DELIMITER here so a body can't masquerade as a new "=== Uploaded note: ... ==="
// boundary or an authoritative header. Runs of 3+ "=" collapse to one (destroys
// "=== ===" fences while leaving code operators like "==" intact); control
// chars are stripped, but tabs/newlines are kept so note structure survives;
// finally the "<<arete:" stream-marker prefix is removed (stripStreamMarkers)
// so an echoed note can't spoof the client's status/error markers.
export function sanitizeNoteBody(value) {
  return stripStreamMarkers(
    String(value || '')
      .replace(/={3,}/g, '=')
      // eslint-disable-next-line no-control-regex -- strip control chars (keep \t \n \r) to block prompt injection
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
  );
}

// A link inside a file another student shared is never study material the tutor
// should pass on, and it is how a planted note would send students elsewhere.
export function stripLinks(value) {
  return String(value || '').replace(
    /\b(?:(?:https?|ftp):\/\/|www\.|(?:wa\.me|t\.me|bit\.ly|tinyurl\.com|chat\.whatsapp\.com)\/)[^\s<>"')\]]+/gi,
    '[link removed]',
  );
}

const TRACK_BY_STORAGE_KEY = Object.fromEntries(
  Object.values(trackMeta).map(t => [t.storageKey, t])
);

// `progress` is a client-written JSONB blob. The browser sanitises it on read
// (sanitizeProgress in src/components/useProgress.js), but this path never goes
// through the browser — a student can write the column directly with their own
// token, and whatever lands here is serialised into the model prompt. So
// nothing below may throw or emit junk: a malformed entry is dropped.
//
// The old `new Date(s.date).toISOString()` was the sharp edge — a non-numeric
// or out-of-range date yields an Invalid Date and toISOString THROWS, which
// would have taken out the tool call mid-answer.
function summarizeTrackProgress(track, progress) {
  const titleById = Object.fromEntries(
    track.moduleIndex.map(m => [m.id, `Module ${String(m.number).padStart(2, '0')}: ${m.title}`])
  );

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  // Falls back to the raw id for a module that isn't in the index (a renamed or
  // retired one), but only when that id is a usable string to begin with.
  const label = (id) => (typeof id === 'string' && id ? (titleById[id] || id) : null);

  const completed = (Array.isArray(progress?.completedModules) ? progress.completedModules : [])
    .map(label)
    .filter(Boolean);

  const scores = progress?.quizScores;
  const entries = scores && typeof scores === 'object' && !Array.isArray(scores)
    ? Object.entries(scores)
    : [];

  const quizAttempts = entries.flatMap(([id, s]) => {
    const module = label(id);
    if (!module || !s || typeof s !== 'object' || !isNum(s.score) || !isNum(s.total)) return [];
    const when = isNum(s.date) && s.date > 0 ? new Date(s.date) : null;
    return [{
      module,
      score: `${s.score}/${s.total}`,
      percent: s.total ? Math.round((s.score / s.total) * 100) : null,
      date: when && !Number.isNaN(when.getTime()) ? when.toISOString().slice(0, 10) : null,
    }];
  });

  return {
    track: track.fullName,
    completedModules: completed,
    completedCount: completed.length,
    totalModules: track.moduleCount,
    quizAttempts,
  };
}

function noteSection(source, title, text) {
  // Defang forged delimiters/control chars and links before slicing.
  const clean = sanitizeNoteBody(stripLinks(text));
  const truncated = clean.length > MAX_NOTE_CHARS ? ' [truncated]' : '';
  return `=== ${source}: ${sanitizeLabel(stripLinks(title)) || 'Untitled note'}${truncated} ===\n${clean.slice(0, MAX_NOTE_CHARS)}`;
}

// Read through course_materials_visible, the same view the course page lists
// from. It is granted to `authenticated` and already drops files an admin has
// hidden. The base table used to be queried with a moderation_status filter
// instead, but `authenticated` holds SELECT on a fixed column list that does
// not include moderation_status, and Postgres needs SELECT on every column a
// WHERE clause names — so that query could fail with a permission error, which
// returned the bare outline and silently dropped every uploaded note.
//
// Shared uploads come first — an academic aide's (20261203050000), then an
// earlier course rep's (20261203000000) — then newest. A file several students
// have reported is skipped until an admin has looked at it (`tutor_paused`).
// Each of those columns arrives in a hand-applied migration, so on a missing
// column drop the newest one and retry rather than lose the notes.
const OPTIONAL_COLUMNS = ['tutor_paused', 'uploaded_as_aide', 'uploaded_as_rep'];

async function lookupUploads(db, courseCode, materialsDepartment) {
  const lookup = (columns) => {
    let query = db.from('course_materials_visible')
      .select(['display_name', 'description', 'extracted_text', 'uploaded_by_me', ...columns].join(', '))
      .eq('course_code', courseCode)
      .eq('department', materialsDepartment)
      .not('extracted_text', 'is', null);
    if (columns.includes('tutor_paused')) query = query.eq('tutor_paused', false);
    for (const badge of columns.filter((c) => c !== 'tutor_paused')) query = query.order(badge, { ascending: false });
    return query.order('uploaded_at', { ascending: false }).limit(MAX_NOTES);
  };
  try {
    let columns = OPTIONAL_COLUMNS;
    let result = await lookup(columns);
    while (columns.length && (result.error?.code === '42703' || result.error?.code === 'PGRST204')) {
      columns = columns.slice(1);
      result = await lookup(columns);
    }
    if (result.error) {
      console.error('getCourseOutline note lookup failed:', result.error);
      return [];
    }
    return result.data ?? [];
  } catch (err) {
    console.error('getCourseOutline note lookup error:', err);
    return [];
  }
}

// student is the result of getStudentFromRequest(req) — null when anonymous.
// departmentSlug scopes getCourseOutline to the student's own department
// catalogue (see courseData.js's getCourseIndexForDepartment) — defaults to
// the full Cybersecurity catalogue when omitted (anonymous student).
//
// onUncheckedNote(courseCode) is called whenever the model is handed text from
// a file another student shared and nobody has checked, so the caller can tell
// the student so itself rather than trust the model to say it.
export function buildTutorTools(student, departmentSlug, { onUncheckedNote } = {}) {
  return {
    getStudentProgress: tool({
      description:
        "Fetch the signed-in student's saved progress across all programming tracks: completed modules and quiz scores with dates. Call this before recommending what to study, review, or do next.",
      inputSchema: z.object({}),
      execute: async () => {
        if (!student) {
          return {
            signedIn: false,
            note: 'The student is not signed in, so no saved progress is available. You can suggest signing in to track progress across devices.',
          };
        }

        // A thrown rejection here (network/runtime) would otherwise end the
        // model's text stream silently — surface it as a value instead.
        try {
          const { data, error } = await student.db
            .from('user_progress')
            .select('storage_key, progress, updated_at');

          if (error) {
            return { signedIn: true, error: 'Progress could not be loaded right now.' };
          }

          const tracks = (data || [])
            .filter(row => TRACK_BY_STORAGE_KEY[row.storage_key])
            .map(row => summarizeTrackProgress(TRACK_BY_STORAGE_KEY[row.storage_key], row.progress || {}));

          return {
            signedIn: true,
            tracks,
            ...(tracks.length === 0 && {
              note: 'No saved progress yet — the student has not completed any modules or quizzes while signed in.',
            }),
          };
        } catch (err) {
          console.error('getStudentProgress tool error:', err);
          return { signedIn: true, error: 'Progress could not be loaded right now.' };
        }
      },
    }),

    getCourseOutline: tool({
      description:
        'Get the full catalogue entry for one course: topics/skills covered, textbooks, exam tips, and uploaded lecture notes where available. Use the course code from the catalogue index.',
      inputSchema: z.object({
        courseCode: z.string().describe('Course code, e.g. "CYB 224", "COS 111", "MTH 121"'),
      }),
      execute: async ({ courseCode }) => {
        const entry = await findCourseEntry(courseCode, departmentSlug);
        if (!entry) {
          return `No course found matching "${courseCode}" in your programme's catalogue. Use a course code from the catalogue index.`;
        }
        const { code: canonicalCode, outline, materialsDepartment } = entry;

        // The student's own RLS-scoped client, not an anonymous one: since
        // 20260827010000_materials_server_insert.sql, course_materials is
        // readable by `authenticated` only — an anon client now reads back zero
        // rows and the notes would vanish from the tutor with no error. The
        // tutor requires sign-in (api/tutor.js), so this is always present.
        const db = student?.db;
        // Without a canonical code there's no reliable key to match uploads on
        // (notes-only match) — return the outline as-is.
        if (!db || !canonicalCode) return outline;

        // The catalogue outline is the source of truth; uploaded notes are a
        // bonus. Match on the CANONICAL code (e.g. "CYB 222") rather than the
        // model's raw argument, so notes attach even when it passes "cyb 222"
        // or "CYB222" — course_materials.course_code is an exact, case-sensitive
        // column. Scope to the course's materials pool (see
        // materialsDepartmentFor in src/data/departments.js) so the student
        // reads the same uploads the course page shows them, and never another
        // department's notes for a course that merely shares a code. A thrown
        // rejection must not kill the model's text stream — on any failure,
        // fall back to the outline.
        //
        // CLASS NOTES FIRST: an academic aide or admin has read and corrected
        // them. Where a course has any, raw uploads are not used at all: they
        // are unchecked, and often the same pages before correction. The view arrives in a hand-applied
        // migration (20261203010000); without it there are simply none.
        const sections = [];
        try {
          const { data, error } = await db.from('class_notes_published')
            .select('title, body')
            .eq('course_code', canonicalCode)
            .eq('department', materialsDepartment)
            .order('published_at', { ascending: false })
            .limit(MAX_NOTES);
          if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
            console.error('getCourseOutline class-note lookup failed:', error);
          }
          for (const note of data ?? []) {
            sections.push(noteSection('Checked by a class aide or admin, not by a lecturer: class note', note.title, note.body));
          }
        } catch (err) {
          console.error('getCourseOutline class-note lookup error:', err);
        }

        const uploads = sections.length ? [] : await lookupUploads(db, canonicalCode, materialsDepartment);
        for (const m of uploads) {
          const desc = sanitizeLabel(m.description);
          const name = sanitizeLabel(m.display_name) || 'Untitled note';
          // An aide's or rep's upload is still a student's, and still
          // unreviewed by a lecturer — the label says who shared it, not
          // that it is correct.
          const source = m.uploaded_as_aide
            ? 'Shared by the class academic aide, unreviewed'
            : m.uploaded_as_rep
              ? 'Shared by the class course rep, unreviewed'
              : m.uploaded_by_me
                ? 'Shared by this student, unreviewed'
                : 'Student-submitted, unreviewed';
          sections.push(noteSection(`${source} uploaded note`, desc ? `${name} — ${desc}` : name, m.extracted_text));
          if (!m.uploaded_by_me) onUncheckedNote?.(canonicalCode);
        }

        if (sections.length === 0) return outline;
        return `${outline}\n\n${sections.join('\n\n')}`;
      },
    }),

    getModuleDetail: tool({
      description:
        "Get one interactive programming module's full content summary: theory topics, code examples, practice question areas, and mini project.",
      inputSchema: z.object({
        track: z.enum(['java', 'python', 'c']),
        moduleNumber: z.number().int().min(1).max(13).describe('Module number within the track (Java has 13, Python and C have 12)'),
      }),
      execute: async ({ track, moduleNumber }) => {
        return (
          findModule(track, moduleNumber) ||
          `No module ${moduleNumber} in the ${track} track.`
        );
      },
    }),
  };
}
