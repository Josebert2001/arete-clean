import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { applyReviews, MAX_BOX } from '../utils/reviewSchedule';

const EMPTY_PROGRESS = { completedModules: [], quizScores: {} };

// ─── Shape validation ────────────────────────────────────────────────────────
// A progress blob crosses two trust boundaries before anything reads it back:
// the browser's own localStorage, and the `user_progress.progress` JSONB column
// — which is written straight from the client, so it holds whatever that
// student's browser (or a hand-written PostgREST call with their own token) put
// there. Nothing downstream re-checks it: the dashboards index into it, and the
// tutor's getStudentProgress tool serialises it into the model prompt.
//
// RLS keeps each blob to its own author, so today the blast radius is a student
// garbling their own session. This exists so that stays true if progress ever
// becomes visible ACROSS users — a leaderboard, a class view — where one
// student's blob would land on another student's screen.
//
// Deliberately lenient: a bad ENTRY is dropped, never the whole blob. Wiping a
// student's real progress because one quiz score went malformed would be a
// worse bug than the one this prevents.

// Generous enough that no real student reaches them; low enough that a crafted
// blob can't be used to make every dashboard render tens of thousands of nodes.
const MAX_ENTRIES = 5000;
const MAX_ID_LENGTH = 200;

// Ids are strings everywhere they are produced — module ids from the data files
// ('foundations', 'sec-intro'), reading ids as `${slug}#${hash}`, review ids as
// `q:${course}:${hash}`. A non-string id could never match any of them, so it
// is junk regardless of where it came from.
function validId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= MAX_ID_LENGTH;
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function sanitizeProgress(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY_PROGRESS };

  const completedModules = Array.isArray(raw.completedModules)
    ? [...new Set(raw.completedModules.filter(validId))].slice(0, MAX_ENTRIES)
    : [];

  const quizScores = {};
  if (raw.quizScores && typeof raw.quizScores === 'object' && !Array.isArray(raw.quizScores)) {
    for (const [id, s] of Object.entries(raw.quizScores)) {
      if (Object.keys(quizScores).length >= MAX_ENTRIES) break;
      if (!validId(id) || !s || typeof s !== 'object') continue;
      // score/total drive the percentage maths on every dashboard; a missing
      // date only costs a merge tie-break, so it defaults instead of rejecting.
      if (!finite(s.score) || !finite(s.total)) continue;
      quizScores[id] = { score: s.score, total: s.total, date: finite(s.date) ? s.date : 0 };
    }
  }

  const clean = { completedModules, quizScores };

  // `items` only exists on the review-queue record. Left absent otherwise so a
  // track record doesn't grow an empty key — mergeProgress relies on that.
  if (raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items)) {
    const items = {};
    for (const [id, state] of Object.entries(raw.items)) {
      if (Object.keys(items).length >= MAX_ENTRIES) break;
      if (!validId(id) || !state || typeof state !== 'object') continue;
      // b and d drive the scheduling maths (isDue, pruneItems); without them
      // the item is unusable. n/l/t are counters that default cleanly.
      if (!finite(state.b) || !finite(state.d)) continue;
      items[id] = {
        // Clamped to the range schedule() itself produces, so a forged box
        // number can't park an item outside the ladder forever.
        b: Math.min(Math.max(Math.round(state.b), 1), MAX_BOX),
        d: Math.round(state.d),
        n: finite(state.n) ? Math.max(0, Math.round(state.n)) : 0,
        l: finite(state.l) ? Math.max(0, Math.round(state.l)) : 0,
        t: finite(state.t) ? state.t : 0,
      };
    }
    clean.items = items;
  }

  // `marks` only exists on records opened with { timestamped: true } (the SIWES
  // checklist and project kits): one { d: 1 | 0, t } per tick, so an untick on
  // one device beats an older tick on another instead of being unioned back.
  if (raw.marks && typeof raw.marks === 'object' && !Array.isArray(raw.marks)) {
    const marks = {};
    for (const [id, mark] of Object.entries(raw.marks)) {
      if (Object.keys(marks).length >= MAX_ENTRIES) break;
      if (!validId(id) || !mark || typeof mark !== 'object') continue;
      if ((mark.d !== 0 && mark.d !== 1) || !finite(mark.t)) continue;
      marks[id] = { d: mark.d, t: mark.t };
    }
    clean.marks = marks;
  }

  return clean;
}

// Union of completed modules; for quiz scores, the most recent attempt wins.
//
// Review-queue state (`items`, under the review-v1 key) merges per item rather
// than per bank, so a student who reviews on their phone and then opens a laptop
// keeps both sessions instead of losing one. Same last-write-wins rule as
// quizScores, just at a finer granularity.
export function mergeProgress(local, cloud) {
  if (!cloud) return local;
  const completedModules = [...new Set([...(local.completedModules || []), ...(cloud.completedModules || [])])];
  const quizScores = { ...(cloud.quizScores || {}) };
  for (const [id, score] of Object.entries(local.quizScores || {})) {
    if (!quizScores[id] || (score.date || 0) >= (quizScores[id].date || 0)) {
      quizScores[id] = score;
    }
  }

  const merged = { completedModules, quizScores };

  // Only carried when one side actually has review state, so the track progress
  // records that never review anything don't grow an empty key.
  if (local?.items || cloud?.items) {
    const items = { ...(cloud.items || {}) };
    for (const [id, item] of Object.entries(local.items || {})) {
      if (!items[id] || (item?.t || 0) >= (items[id]?.t || 0)) {
        items[id] = item;
      }
    }
    merged.items = items;
  }

  // Timestamped ticks: the newer mark for an id wins, whichever device made it,
  // and decides that id's place in completedModules. Ids with no mark keep the
  // plain union above. On an exact tie the untick wins, so the result does not
  // depend on which side is "local" and two devices settle on the same answer.
  if (local?.marks || cloud?.marks) {
    const marks = { ...(cloud.marks || {}) };
    for (const [id, mark] of Object.entries(local.marks || {})) {
      const other = marks[id];
      const t = mark?.t || 0;
      const otherT = other?.t || 0;
      if (!other || t > otherT || (t === otherT && mark.d < other.d)) {
        marks[id] = mark;
      }
    }
    merged.marks = marks;
    merged.completedModules = [...new Set([
      ...completedModules.filter(id => !marks[id] || marks[id].d === 1),
      ...Object.keys(marks).filter(id => marks[id].d === 1),
    ])];
  }

  return merged;
}

// Order-independent fingerprint, so "nothing changed" is not mistaken for a
// change just because a merge listed the same ids in a different order.
export function progressFingerprint(p) {
  if (!p) return '';
  const sortKeys = obj => Object.fromEntries(Object.entries(obj || {}).sort(([a], [b]) => a.localeCompare(b)));
  return JSON.stringify({
    c: [...(p.completedModules || [])].sort(),
    q: sortKeys(p.quizScores),
    i: p.items ? sortKeys(p.items) : null,
    m: p.marks ? sortKeys(p.marks) : null,
  });
}

// How many times a sync re-reads and re-merges after losing a race to another
// device's write before giving up until the next change, refocus or reconnect.
const MAX_SYNC_ATTEMPTS = 4;

// Read the cloud row, merge it with local, and write the result back only if it
// differs from what the cloud already holds. Used by timestamped records, so a
// device that has been open for hours cannot overwrite ticks another device
// made in the meantime: it merges them in first.
//
// The write is a compare-and-swap on `updated_at`: it only lands if the row
// still carries the `updated_at` that was read. Without that, two devices that
// read the same row in the same save window would each write their own merge,
// and the later write would silently drop the other device's tick. A lost race
// shows up as an update matching no row (or, for a row that did not exist yet,
// a unique violation on insert); the loop then re-reads and merges again. No
// migration is needed: `updated_at` is written by the client on every save.
//
// Returns the merged record, or null when a read or write failed or the race
// kept being lost (local state is then left untouched and the next change,
// refocus or reconnect tries again).
export async function pullMergePush(client, userId, storageKey, local) {
  for (let attempt = 0; attempt < MAX_SYNC_ATTEMPTS; attempt++) {
    const { data, error } = await client
      .from('user_progress')
      .select('progress, updated_at')
      .eq('user_id', userId)
      .eq('storage_key', storageKey)
      .maybeSingle();
    if (error) {
      console.warn('Progress cloud sync failed:', error.message);
      return null;
    }
    const cloud = data?.progress ? sanitizeProgress(data.progress) : null;
    const merged = mergeProgress(local, cloud);
    if (cloud && progressFingerprint(merged) === progressFingerprint(cloud)) return merged;

    const updatedAt = new Date().toISOString();
    if (!data) {
      const { error: insertError } = await client
        .from('user_progress')
        .insert({ user_id: userId, storage_key: storageKey, progress: merged, updated_at: updatedAt });
      if (insertError?.code === '23505') continue; // another device created the row first
      if (insertError) {
        console.warn('Progress cloud sync failed:', insertError.message);
        return null;
      }
      return merged;
    }

    let update = client
      .from('user_progress')
      .update({ progress: merged, updated_at: updatedAt })
      .eq('user_id', userId)
      .eq('storage_key', storageKey);
    update = data.updated_at == null
      ? update.is('updated_at', null)
      : update.eq('updated_at', data.updated_at);
    const { data: written, error: updateError } = await update.select('storage_key');
    if (updateError) {
      console.warn('Progress cloud sync failed:', updateError.message);
      return null;
    }
    if (written?.length) return merged;
    // No row matched: another device wrote since the read. Merge again.
  }
  console.warn('Progress cloud sync failed: the record kept changing on another device; will retry later.');
  return null;
}

// The time stamped on a new tick, untick or reset. Never earlier than one past
// the newest mark this device already holds, which includes every mark merged
// in from the cloud. Device clocks are not trusted to agree: an untick made on
// a phone whose clock runs an hour slow, after it has synced a tick from a
// laptop, must still beat that tick. Taking the max makes any change made
// after seeing another device's change order after it (a Lamport clock), and
// falls back to the wall clock only for edits neither device had seen yet.
export function nextMarkTime(marks) {
  let newest = 0;
  for (const mark of Object.values(marks || {})) {
    if (finite(mark?.t) && mark.t > newest) newest = mark.t;
  }
  return Math.max(Date.now(), newest + 1);
}

// Attach `marks` only when there are some, so untimestamped records never grow
// the key.
function withMarks(p, marks) {
  if (!marks) return p;
  return { ...p, marks };
}

export function readProgress(storageKey) {
  if (!storageKey || typeof localStorage === 'undefined') {
    return { ...EMPTY_PROGRESS };
  }

  try {
    const raw = localStorage.getItem(storageKey);
    // Sanitised on the way in: localStorage is editable by anything running on
    // the origin, including the student themselves via devtools.
    return raw ? sanitizeProgress(JSON.parse(raw)) : { ...EMPTY_PROGRESS };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

// `timestamped: true` is for records a student ticks AND unticks (the SIWES
// checklist and project kits). Each tick carries a time, so the newer choice
// wins across devices, and the record syncs more carefully: every push reads
// and merges the cloud row first, it re-syncs when the tab comes back into view
// or the connection returns, and a pending push is sent at once when the tab is
// hidden instead of waiting out the debounce. Other records keep the plain
// union-and-overwrite behaviour; their shape is read by the dashboards and the
// tutor, so it does not change.
export function useProgress(storageKey = 'cos222-progress-v1', { timestamped = false } = {}) {
  const { user } = useAuth();
  const [progress, setProgress] = useState(() => readProgress(storageKey));
  const [loadedKey, setLoadedKey] = useState(storageKey);
  const [pulledKey, setPulledKey] = useState(null);
  const syncKey = user && storageKey ? `${user.id}:${storageKey}` : null;
  const latest = useRef(progress);
  const lastSynced = useRef(null);
  const pending = useRef(false);

  useEffect(() => { latest.current = progress; }, [progress]);

  // Timestamped records only: merge-then-write, and fold anything the cloud
  // had into local state.
  const syncNow = useCallback(() => {
    if (!timestamped || !user || !supabase || !storageKey) return;
    pending.current = false;
    pullMergePush(supabase, user.id, storageKey, latest.current).then(merged => {
      if (!merged) return;
      // Remembered per user and key: a fingerprint from another account or
      // another record must never make a real change look already synced.
      lastSynced.current = { key: syncKey, fp: progressFingerprint(merged) };
      if (progressFingerprint(merged) !== progressFingerprint(latest.current)) {
        setProgress(current => mergeProgress(current, merged));
      }
    });
  }, [timestamped, user, storageKey, syncKey]);

  // Pull cloud progress once per user/track and merge it into local state.
  useEffect(() => {
    if (!syncKey || !supabase) return;
    let cancelled = false;
    const [userId, key] = [syncKey.slice(0, syncKey.indexOf(':')), syncKey.slice(syncKey.indexOf(':') + 1)];
    supabase
      .from('user_progress')
      .select('progress')
      .eq('user_id', userId)
      .eq('storage_key', key)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        // The column is client-written, so treat what comes back as untrusted
        // even though RLS guarantees it is this student's own row.
        if (data?.progress) setProgress(local => mergeProgress(local, sanitizeProgress(data.progress)));
        setPulledKey(syncKey);
      });
    return () => { cancelled = true; };
  }, [syncKey]);

  // Push changes to the cloud, debounced. Only after the initial pull so a
  // stale local state can't overwrite newer cloud progress.
  useEffect(() => {
    if (!user || !supabase || !storageKey || pulledKey !== syncKey) return;
    if (timestamped) {
      if (lastSynced.current?.key === syncKey && progressFingerprint(progress) === lastSynced.current.fp) return;
      pending.current = true;
      const timer = setTimeout(syncNow, 1000);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      supabase
        .from('user_progress')
        .upsert(
          { user_id: user.id, storage_key: storageKey, progress, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,storage_key' }
        )
        .then(({ error }) => {
          if (error) console.warn('Progress cloud sync failed:', error.message);
        });
    }, 1000);
    return () => clearTimeout(timer);
  }, [progress, user, storageKey, pulledKey, syncKey, timestamped, syncNow]);

  // Timestamped records: pick up another device's changes when the student
  // comes back to this tab or reconnects, and don't lose a tick made in the
  // last second before the tab is closed or backgrounded.
  useEffect(() => {
    if (!timestamped || !syncKey || pulledKey !== syncKey || typeof document === 'undefined') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (pending.current) syncNow();
      } else {
        syncNow();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', syncNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', syncNow);
    };
  }, [timestamped, syncKey, pulledKey, syncNow]);

  // If the storageKey changes on a mounted instance (e.g. switching tracks
  // within the same route), reload from the new key during render — before any
  // effect can persist the previous track's progress into it.
  if (loadedKey !== storageKey) {
    setLoadedKey(storageKey);
    setProgress(readProgress(storageKey));
  }

  useEffect(() => {
    if (!storageKey || loadedKey !== storageKey || typeof localStorage === 'undefined') return; // mid key-change; skip the stale write
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
    } catch (e) {
      console.warn('Progress could not be saved to localStorage:', e);
    }
  }, [progress, storageKey, loadedKey]);

  const mark = (p, moduleId, done) =>
    timestamped ? { ...p.marks, [moduleId]: { d: done ? 1 : 0, t: nextMarkTime(p.marks) } } : p.marks;

  const markComplete = (moduleId) => {
    setProgress(p => p.completedModules.includes(moduleId)
      ? p
      : withMarks({ ...p, completedModules: [...p.completedModules, moduleId] }, mark(p, moduleId, true)));
  };

  const markIncomplete = (moduleId) => {
    setProgress(p => withMarks({
      ...p,
      completedModules: p.completedModules.filter(id => id !== moduleId)
    }, mark(p, moduleId, false)));
  };

  const setQuizScore = (moduleId, score, total) => {
    setProgress(p => ({
      ...p,
      quizScores: { ...p.quizScores, [moduleId]: { score, total, date: Date.now() } }
    }));
  };

  // Commit a whole review session's outcomes at once: [{ id, correct }].
  //
  // One setProgress call for the entire batch, so the debounced cloud push
  // uploads the progress blob once per session rather than once per question.
  // Calling this per answered item would defeat the point — see applyReviews.
  const recordReviews = (outcomes) => {
    if (!Array.isArray(outcomes) || outcomes.length === 0) return;
    setProgress(p => ({ ...p, items: applyReviews(p.items, outcomes) }));
  };

  // A timestamped record records every cleared tick as a newer untick, so the
  // reset wins over the cloud copy instead of being merged straight back.
  const reset = () => setProgress(p => {
    if (!timestamped) return { completedModules: [], quizScores: {} };
    const t = nextMarkTime(p.marks);
    const ids = new Set([...p.completedModules, ...Object.keys(p.marks || {})]);
    return { completedModules: [], quizScores: {}, marks: Object.fromEntries([...ids].map(id => [id, { d: 0, t }])) };
  });

  const isComplete = (moduleId) => progress.completedModules.includes(moduleId);

  return { progress, markComplete, markIncomplete, setQuizScore, recordReviews, reset, isComplete };
}
