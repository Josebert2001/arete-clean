import { useState, useEffect } from 'react';
import { bankKeyOf, loadBank } from '../data/lectureNotes/banks.js';

const EMPTY = [];

// Fetches one of a course's question banks — 'quiz' (MCQ) or 'examPrep'
// (written) — from its own chunk (see data/lectureNotes/banks.js), and only
// while `enabled`: the course page asks for a bank when Practice is opened, so
// a student who came to read the notes never downloads one.
//
// Status is 'idle' (no such bank, or not asked for yet), 'loading', 'ready' or
// 'error'. Handle 'error' — a failed chunk load on a flaky connection must not
// leave Practice blank.
//
// A course carrying the bank inline (test fixtures) is 'ready' at once.
export function useCourseBank(course, kind, enabled = true) {
  const inline = Array.isArray(course?.[kind]) ? course[kind] : null;
  const key = inline ? null : bankKeyOf(course, kind);
  const wanted = Boolean(enabled && key);

  // Remembers the key it was loaded for, so switching course reads as
  // 'loading' at once instead of briefly showing the previous course's bank.
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!wanted) return undefined;
    let cancelled = false;
    loadBank({ [kind === 'quiz' ? 'quizKey' : 'examPrepKey']: key }, kind).then(
      (bank) => { if (!cancelled) setLoaded({ key, bank: bank ?? EMPTY }); },
      () => { if (!cancelled) setLoaded({ key, error: true }); },
    );
    return () => { cancelled = true; };
  }, [wanted, key, kind]);

  if (inline) return { status: 'ready', bank: inline };
  if (!wanted) return { status: 'idle', bank: EMPTY };
  if (loaded?.key !== key) return { status: 'loading', bank: EMPTY };
  if (loaded.error) return { status: 'error', bank: EMPTY };
  return { status: 'ready', bank: loaded.bank };
}
