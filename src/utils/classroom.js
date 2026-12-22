/**
 * Tutorial classes (migration 20261216000000_tutorial_classes.sql): the pure
 * parts — turning the board's raw counts into a status per student and room,
 * tidying a typed join code, and reading database errors.
 *
 * The database returns counts, not statuses, so the wording lives here where
 * it can be tested and changed without a migration.
 */

import { LINUX_LAB_MISSIONS } from '../data/linuxLabMissions';

/** Codes use A–Z and 2–9 without I, O, 0 and 1, which are read aloud wrongly. */
export const JOIN_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

/** "abc 23x" → "ABC23X". Spaces, dashes and lower case are what people type. */
export function normaliseJoinCode(input) {
  return String(input ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
}

/** How often the tutor's board asks for fresh counts, in milliseconds. */
export const BOARD_POLL_MS = 10_000;

/**
 * One board cell. `cell` is a row of tutor_class_board()'s `cells` (or
 * undefined when the student has not touched the room); `totalSteps` is the
 * room's step count from trackMeta.
 *
 * `checked` is how many of the task's answers the database itself checked
 * (migration 20261222151500). A solve the browser only claimed says "not
 * checked". Without that migration `checked` is missing and nothing is said.
 *
 * Status order is progress order: solved beats a wrong flag beats a quiz
 * beats reading, so a cell never looks like it went backwards.
 */
export function cellState(cell, totalSteps, kind = 'room') {
  if (!cell) return { status: 'none', label: 'Not started' };
  if (kind === 'lab') return labCellState(cell, totalSteps);
  const wrong = Number(cell.flag_wrong) || 0;
  if (cell.solved) {
    const word = cell.checked === 0 ? 'Solved, not checked' : 'Solved';
    return { status: cell.checked === 0 ? 'claimed' : 'solved', label: wrong ? `${word} · ${wrong} wrong ${wrong === 1 ? 'try' : 'tries'}` : word };
  }
  if (wrong > 0) return { status: 'flag', label: `Flag: ${wrong} wrong ${wrong === 1 ? 'try' : 'tries'}` };
  if (cell.quiz_total) return { status: 'quiz', label: `Quiz ${cell.quiz_score}/${cell.quiz_total}` };
  const steps = Number(cell.steps) || 0;
  if (steps > 0) {
    return { status: 'reading', label: totalSteps ? `${Math.min(steps, totalSteps)}/${totalSteps} steps` : `${steps} steps` };
  }
  if (cell.opened) return { status: 'opened', label: 'Opened' };
  return { status: 'none', label: 'Not started' };
}

// The Linux Lab has missions, not a flag: progress is how many missions are
// solved, and every wrong answer is counted (never the text typed).
function labCellState(cell, totalMissions) {
  const wrong = Number(cell.flag_wrong) || 0;
  const wrongText = `${wrong} wrong ${wrong === 1 ? 'answer' : 'answers'}`;
  const unchecked = cell.checked != null && cell.checked < (cell.solved ? (totalMissions ?? 1) : (Number(cell.steps) || 0));
  if (cell.solved) {
    const word = unchecked ? `All solved, ${cell.checked} checked` : 'All solved';
    return { status: unchecked ? 'claimed' : 'solved', label: wrong ? `${word} · ${wrongText}` : word };
  }
  const solved = Number(cell.steps) || 0;
  if (solved > 0) {
    const of = totalMissions ? `${Math.min(solved, totalMissions)}/${totalMissions}` : String(solved);
    const word = unchecked ? `${of} missions, ${cell.checked} checked` : `${of} missions`;
    return { status: 'reading', label: wrong ? `${word} · ${wrongText}` : word };
  }
  if (wrong > 0) return { status: 'flag', label: wrongText };
  if (cell.opened) return { status: 'opened', label: 'Opened the lab' };
  return { status: 'none', label: 'Not started' };
}

/** Index board cells by `${student_id}#${module_id}`. */
export function indexCells(cells) {
  const map = new Map();
  for (const cell of cells ?? []) map.set(`${cell.student_id}#${cell.module_id}`, cell);
  return map;
}

/** How many members solved each task: { [moduleId]: count }. */
export function solvedCounts(cells) {
  const counts = {};
  for (const cell of cells ?? []) {
    if (cell.solved) counts[cell.module_id] = (counts[cell.module_id] ?? 0) + 1;
  }
  return counts;
}

/**
 * Whether a Supabase error means the migration has not been applied yet
 * (function missing), as opposed to a real failure. Migrations here are run by
 * hand, so the classroom must say "not set up yet" rather than "error".
 */
export function isMissingFunction(error) {
  if (!error) return false;
  return error.code === 'PGRST202' || error.code === '42883';
}

/** A short "2 min ago" for the board's last-activity column. */
export function timeAgo(iso, now = Date.now()) {
  if (!iso) return '—';
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

/** The plain-words message for an error a join or a class action raised. */
export function classErrorMessage(error) {
  if (!error) return '';
  if (isMissingFunction(error)) return 'Classes are not set up on this site yet. Ask the site admin to apply the classroom update.';
  const text = String(error.message ?? '');
  if (error.code === 'P0002') return 'No open class has that code. Check it with your tutor.';
  if (error.code === '54000') return 'Too many tries. Wait a few minutes, then try again.';
  if (error.code === '42501') return text.includes('tutor') ? "You don't run this class." : 'You are not allowed to do that.';
  if (error.code === '22023' && text) return text.charAt(0).toUpperCase() + text.slice(1) + '.';
  return 'Something went wrong. Check your connection and try again.';
}

const STEP_NAMES = {
  brief: 'the brief',
  code: 'the worked examples',
  try: 'running it',
  check: 'the practice questions',
  flag: 'the flag',
  build: 'the build task',
  wrap: 'the wrap-up',
};

/** A mission step key ("learn-2", "flag") in words for the tutor. */
export function stepLabel(key) {
  if (!key) return '';
  const learn = /^learn-(\d+)$/.exec(key);
  if (learn) return `theory part ${learn[1]}`;
  if (STEP_NAMES[key]) return STEP_NAMES[key];
  const mission = LINUX_LAB_MISSIONS.find((m) => m.id === key);
  return mission ? `the "${mission.title}" mission` : key;
}
