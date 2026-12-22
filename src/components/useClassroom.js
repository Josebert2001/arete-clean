import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { isMissingFunction } from '../utils/classroom';

/**
 * The student's side of tutorial classes (migration 20261216000000).
 *
 * The open classes a student is in are cached for a minute and shared by every
 * page, because the room page asks on each visit and most students are in no
 * class at all: one small call a minute, not one per page.
 */
const CACHE_MS = 60_000;
let cache = null; // { userId, at, classes, missing }
const listeners = new Set();

function publish(next) {
  cache = next;
  for (const fn of listeners) fn(next);
}

async function fetchClasses(userId) {
  const { data, error } = await supabase.rpc('student_my_classes');
  if (error) {
    if (isMissingFunction(error)) {
      publish({ userId, at: Date.now(), classes: [], missing: true });
      return null;
    }
    throw error;
  }
  publish({ userId, at: Date.now(), classes: Array.isArray(data) ? data : [], missing: false });
  return null;
}

/** For tests: forget the shared cache. */
export function resetClassroomCache() {
  cache = null;
}

/**
 * The open classes the signed-in student is in.
 * status: 'loading' | 'ready' | 'missing' (not set up on this database) | 'error'
 */
export function useMyClasses() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const fresh = cache && cache.userId === userId;
  const [state, setState] = useState(() => ({
    status: fresh ? (cache.missing ? 'missing' : 'ready') : 'loading',
    classes: fresh ? cache.classes : [],
  }));

  useEffect(() => {
    const onChange = (next) => {
      if (next.userId !== userId) return;
      setState({ status: next.missing ? 'missing' : 'ready', classes: next.classes });
    };
    listeners.add(onChange);
    return () => listeners.delete(onChange);
  }, [userId]);

  const reload = useCallback(async () => {
    if (!supabase || !userId) return;
    try {
      await fetchClasses(userId);
    } catch {
      setState(prev => ({ ...prev, status: 'error' }));
    }
  }, [userId]);

  useEffect(() => {
    if (!supabase || !userId) return;
    if (cache && cache.userId === userId && Date.now() - cache.at < CACHE_MS) return;
    let active = true;
    (async () => {
      try {
        await fetchClasses(userId);
      } catch {
        if (active) setState(prev => ({ ...prev, status: 'error' }));
      }
    })();
    return () => { active = false; };
  }, [userId]);

  // Signed out, or no database configured: no classes, nothing to wait for.
  if (!supabase || !userId) return { status: 'ready', classes: [], reload };
  return { ...state, reload };
}

/**
 * What a room page needs when that room is a task in one of the student's open
 * classes: the class, a way to report work, and the "I'm stuck" switch.
 * Outside a class `klass` is null and report() does nothing, so the page can
 * call it unconditionally.
 */
export function useClassReporter(moduleId) {
  const { classes } = useMyClasses();
  const klass = moduleId ? (classes.find(c => (c.tasks ?? []).includes(moduleId)) ?? null) : null;
  const [reportFailed, setReportFailed] = useState(false);
  const opened = useRef(null);

  // Resolves true only when at least one class recorded the event. The
  // database answers 0, not an error, when the class has closed, the student
  // was removed, or the event limit was reached, so 0 counts as not delivered.
  const report = useCallback(async (kind, extra = {}) => {
    if (!klass || !supabase) return false;
    const { data, error } = await supabase.rpc('student_report_class_event', {
      p_module: moduleId,
      p_kind: kind,
      p_step: extra.step ?? null,
      p_score: extra.score ?? null,
      p_total: extra.total ?? null,
    });
    const delivered = !error && Number(data) > 0;
    setReportFailed(!delivered);
    // A closed class or a removal: refresh, so the banner goes away.
    if (!error && !delivered && cache?.userId) {
      fetchClasses(cache?.userId).catch(() => setReportFailed(true));
    }
    return delivered;
  }, [klass, moduleId]);

  // A right answer goes to the database to be checked against its own hash, so
  // the board can tell a checked solve from a claimed one. `fallbackKind` is
  // sent as an ordinary (unchecked) report when the database cannot check it:
  // the migration is not applied yet, or it holds no answer for this task.
  // Call only with an answer this page already found right; a wrong one is
  // never sent.
  const submitAnswer = useCallback(async (stepKey, answer, fallbackKind) => {
    if (!klass || !supabase) return false;
    const { data, error } = await supabase.rpc('student_submit_class_answer', {
      p_module: moduleId, p_step: stepKey, p_answer: answer,
    });
    if (!error && data === 'recorded') {
      setReportFailed(false);
      return true;
    }
    if (error && !isMissingFunction(error)) {
      setReportFailed(true);
      return false;
    }
    return report(fallbackKind, { step: stepKey });
  }, [klass, moduleId, report]);

  // "Opened" once per room per visit.
  useEffect(() => {
    if (!klass || opened.current === moduleId) return;
    opened.current = moduleId;
    report('opened');
  }, [klass, moduleId, report]);

  const stuck = klass?.stuck && klass.stuck.module_id === moduleId ? klass.stuck : null;

  const setStuck = useCallback(async (isStuck, stepKey) => {
    const delivered = await report(isStuck ? 'stuck' : 'unstuck', { step: stepKey ?? null });
    if (delivered && cache) {
      publish({
        ...cache,
        classes: cache.classes.map(c => (c.id === klass?.id
          ? { ...c, stuck: isStuck ? { module_id: moduleId, step_key: stepKey ?? null } : null }
          : c)),
      });
    }
  }, [report, klass, moduleId]);

  return { klass, report, submitAnswer, stuck, setStuck, reportFailed };
}
