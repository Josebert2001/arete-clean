import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import {
  mergeProgress, nextMarkTime, progressFingerprint, pullMergePush, sanitizeProgress, useProgress,
} from '../components/useProgress';
import { supabase } from '../lib/supabase';

// An in-memory user_progress table standing in for Supabase, so two "devices"
// can be played out against one cloud row. `rows` holds the progress blob and
// `stamps` the row's updated_at, which the timestamped sync compares-and-swaps
// on. `afterRead` runs once after the next read returns, to let a test slip
// another device's write in between a sync's read and its write.
const cloud = vi.hoisted(() => ({ rows: {}, stamps: {}, writes: 0, failWrites: false, afterRead: null, version: 0 }));

vi.mock('../lib/supabase', () => {
  const table = () => {
    const filters = {};
    let op = null;
    const id = () => `${filters.user_id}:${filters.storage_key}`;
    const run = async () => {
      if (op.kind !== 'update') return { error: null };
      if (cloud.failWrites) return { data: null, error: { message: 'offline' } };
      const key = id();
      const matches = key in cloud.rows
        && ('updated_at' in filters ? (cloud.stamps[key] ?? null) === filters.updated_at : true);
      if (!matches) return { data: [], error: null };
      cloud.writes += 1;
      cloud.rows[key] = structuredClone(op.values.progress);
      cloud.stamps[key] = `${op.values.updated_at}#${++cloud.version}`;
      return { data: [{ storage_key: filters.storage_key }], error: null };
    };
    const query = {
      select: () => query,
      eq: (col, val) => { filters[col] = val; return query; },
      is: (col, val) => { filters[col] = val; return query; },
      maybeSingle: async () => {
        const key = id();
        const row = cloud.rows[key];
        const result = { data: row ? { progress: structuredClone(row), updated_at: cloud.stamps[key] ?? null } : null, error: null };
        const hook = cloud.afterRead;
        cloud.afterRead = null;
        if (hook) hook();
        return result;
      },
      insert: async (row) => {
        if (cloud.failWrites) return { error: { message: 'offline' } };
        const key = `${row.user_id}:${row.storage_key}`;
        if (key in cloud.rows) return { error: { code: '23505', message: 'duplicate key' } };
        cloud.writes += 1;
        cloud.rows[key] = structuredClone(row.progress);
        cloud.stamps[key] = `${row.updated_at}#${++cloud.version}`;
        return { error: null };
      },
      update: (values) => { op = { kind: 'update', values }; return query; },
      then: (resolve, reject) => run().then(resolve, reject),
    };
    return query;
  };
  return { supabase: { from: () => table() } };
});

// Another device writing the row directly, bumping its updated_at.
function otherDeviceWrites(progress) {
  const key = `u1:${KEY}`;
  cloud.rows[key] = progress;
  cloud.stamps[key] = `other#${++cloud.version}`;
}

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const KEY = 'siwes-checklist-v1';
const row = () => cloud.rows[`u1:${KEY}`];
const opts = { timestamped: true };
const WAIT = { timeout: 3000 };

beforeEach(() => {
  localStorage.clear();
  cloud.rows = {};
  cloud.stamps = {};
  cloud.writes = 0;
  cloud.failWrites = false;
  cloud.afterRead = null;
  vi.restoreAllMocks();
});

describe('timestamped marks: sanitize and merge', () => {
  it('keeps valid marks and drops malformed ones', () => {
    const clean = sanitizeProgress({
      completedModules: ['a'],
      marks: { a: { d: 1, t: 5 }, b: { d: 2, t: 5 }, c: { d: 0, t: 'x' }, '': { d: 1, t: 1 } },
    });
    expect(clean.marks).toEqual({ a: { d: 1, t: 5 } });
  });

  it('never adds marks to records that do not use them', () => {
    expect(sanitizeProgress({ completedModules: ['a'] })).not.toHaveProperty('marks');
    expect(mergeProgress({ completedModules: ['a'] }, { completedModules: ['b'] })).not.toHaveProperty('marks');
  });

  it('lets a newer untick beat an older tick from the other side', () => {
    const local = { completedModules: [], marks: { a: { d: 0, t: 200 } } };
    const other = { completedModules: ['a'], marks: { a: { d: 1, t: 100 } } };
    expect(mergeProgress(local, other).completedModules).toEqual([]);
    expect(mergeProgress(other, local).completedModules).toEqual([]);
  });

  it('lets a newer tick beat an older untick', () => {
    const local = { completedModules: ['a'], marks: { a: { d: 1, t: 300 } } };
    const other = { completedModules: [], marks: { a: { d: 0, t: 200 } } };
    expect(mergeProgress(other, local).completedModules).toEqual(['a']);
  });

  it('unions ticks made on different devices', () => {
    const a = { completedModules: ['a'], marks: { a: { d: 1, t: 1 } } };
    const b = { completedModules: ['b'], marks: { b: { d: 1, t: 2 } } };
    expect(mergeProgress(a, b).completedModules.sort()).toEqual(['a', 'b']);
  });

  it('settles an exact tie the same way whichever side is local', () => {
    const tick = { completedModules: ['a'], marks: { a: { d: 1, t: 100 } } };
    const untick = { completedModules: [], marks: { a: { d: 0, t: 100 } } };
    expect(mergeProgress(tick, untick).marks.a.d).toBe(0);
    expect(mergeProgress(untick, tick).marks.a.d).toBe(0);
  });

  it('stamps a new mark after every mark already held, even one from a clock running ahead', () => {
    const ahead = Date.now() + 60 * 60 * 1000;
    expect(nextMarkTime({ a: { d: 1, t: ahead } })).toBe(ahead + 1);
    expect(nextMarkTime({})).toBeGreaterThan(0);
  });

  it('fingerprints ignore order', () => {
    expect(progressFingerprint({ completedModules: ['a', 'b'], marks: { a: { d: 1, t: 1 }, b: { d: 1, t: 1 } } }))
      .toBe(progressFingerprint({ completedModules: ['b', 'a'], marks: { b: { d: 1, t: 1 }, a: { d: 1, t: 1 } } }));
  });
});

describe('useProgress({ timestamped: true }) against the cloud', () => {
  it('an untick here reaches the cloud and stays unticked', async () => {
    cloud.rows[`u1:${KEY}`] = { completedModules: ['a'], quizScores: {}, marks: { a: { d: 1, t: 100 } } };
    const { result } = renderHook(() => useProgress(KEY, opts));
    await waitFor(() => expect(result.current.isComplete('a')).toBe(true), WAIT);

    act(() => result.current.markIncomplete('a'));
    await waitFor(() => expect(row().marks.a.d).toBe(0), WAIT);
    expect(row().completedModules).not.toContain('a');
    expect(result.current.isComplete('a')).toBe(false);
  });

  it('a stale device does not bring back a step another device unticked', async () => {
    localStorage.setItem(KEY, JSON.stringify({ completedModules: ['a'], quizScores: {}, marks: { a: { d: 1, t: 100 } } }));
    cloud.rows[`u1:${KEY}`] = { completedModules: [], quizScores: {}, marks: { a: { d: 0, t: 500 } } };
    const { result } = renderHook(() => useProgress(KEY, opts));
    await waitFor(() => expect(result.current.isComplete('a')).toBe(false), WAIT);
    // Give a push the chance to run: it must not write the stale tick back.
    await new Promise(r => setTimeout(r, 1300));
    expect(row().marks.a.d).toBe(0);
  });

  it('a push merges in ticks another device made meanwhile instead of overwriting them', async () => {
    const { result } = renderHook(() => useProgress(KEY, opts));
    await new Promise(r => setTimeout(r, 50)); // first pull done
    // The other device ticks "b" while this one is open.
    otherDeviceWrites({ completedModules: ['b'], quizScores: {}, marks: { b: { d: 1, t: Date.now() } } });

    act(() => result.current.markComplete('a'));
    await waitFor(() => expect(row().completedModules.sort()).toEqual(['a', 'b']), WAIT);
    await waitFor(() => expect(result.current.isComplete('b')).toBe(true), WAIT);
  });

  it('coming back to the tab picks up the other device\'s changes', async () => {
    const { result } = renderHook(() => useProgress(KEY, opts));
    await new Promise(r => setTimeout(r, 50));
    otherDeviceWrites({ completedModules: ['c'], quizScores: {}, marks: { c: { d: 1, t: Date.now() } } });

    act(() => document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(result.current.isComplete('c')).toBe(true), WAIT);
  });

  it('does not rewrite the cloud when nothing changed', async () => {
    cloud.rows[`u1:${KEY}`] = { completedModules: ['a'], quizScores: {}, marks: { a: { d: 1, t: 100 } } };
    const { result } = renderHook(() => useProgress(KEY, opts));
    await waitFor(() => expect(result.current.isComplete('a')).toBe(true), WAIT);
    await new Promise(r => setTimeout(r, 1300));
    expect(cloud.writes).toBe(0);
  });

  it('retries a failed save when the connection comes back', async () => {
    cloud.failWrites = true;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useProgress(KEY, opts));
    await new Promise(r => setTimeout(r, 50));
    act(() => result.current.markComplete('a'));
    await new Promise(r => setTimeout(r, 1300));
    expect(row()).toBeUndefined();

    cloud.failWrites = false;
    act(() => window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(row()?.completedModules).toEqual(['a']), WAIT);
  });

  it('a reset sticks instead of being merged back from the cloud', async () => {
    cloud.rows[`u1:${KEY}`] = { completedModules: ['a', 'b'], quizScores: {}, marks: { a: { d: 1, t: 100 }, b: { d: 1, t: 100 } } };
    const { result } = renderHook(() => useProgress(KEY, opts));
    await waitFor(() => expect(result.current.isComplete('b')).toBe(true), WAIT);
    act(() => result.current.reset());
    await waitFor(() => expect(row().completedModules).toEqual([]), WAIT);
    expect(result.current.isComplete('a')).toBe(false);
  });

  it('an untick on a device whose clock runs behind still beats the tick it synced', async () => {
    // The other device's clock is an hour ahead, so its tick carries a future time.
    const ahead = Date.now() + 60 * 60 * 1000;
    cloud.rows[`u1:${KEY}`] = { completedModules: ['a'], quizScores: {}, marks: { a: { d: 1, t: ahead } } };
    const { result } = renderHook(() => useProgress(KEY, opts));
    await waitFor(() => expect(result.current.isComplete('a')).toBe(true), WAIT);

    act(() => result.current.markIncomplete('a'));
    await waitFor(() => expect(row().marks.a.d).toBe(0), WAIT);
    expect(row().marks.a.t).toBeGreaterThan(ahead);
    expect(result.current.isComplete('a')).toBe(false);
  });
});

describe('pullMergePush: two devices saving at once', () => {
  const client = () => supabase;

  it('keeps the other device\'s tick when it lands between this read and this write', async () => {
    cloud.rows[`u1:${KEY}`] = { completedModules: [], quizScores: {}, marks: {} };
    cloud.stamps[`u1:${KEY}`] = 'start';
    // Right after this device reads, the other device saves its tick of "b".
    cloud.afterRead = () => otherDeviceWrites({ completedModules: ['b'], quizScores: {}, marks: { b: { d: 1, t: 50 } } });

    const local = { completedModules: ['a'], quizScores: {}, marks: { a: { d: 1, t: 60 } } };
    const merged = await pullMergePush(client(), 'u1', KEY, local);

    expect(row().completedModules.sort()).toEqual(['a', 'b']);
    expect(merged.completedModules.sort()).toEqual(['a', 'b']);
  });

  it('retries when another device creates the row first', async () => {
    cloud.afterRead = () => otherDeviceWrites({ completedModules: ['b'], quizScores: {}, marks: { b: { d: 1, t: 50 } } });

    const local = { completedModules: ['a'], quizScores: {}, marks: { a: { d: 1, t: 60 } } };
    const merged = await pullMergePush(client(), 'u1', KEY, local);

    expect(row().completedModules.sort()).toEqual(['a', 'b']);
    expect(merged.completedModules.sort()).toEqual(['a', 'b']);
  });

  it('gives up for now, without writing a partial merge, if the row keeps changing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    cloud.rows[`u1:${KEY}`] = { completedModules: [], quizScores: {}, marks: {} };
    cloud.stamps[`u1:${KEY}`] = 'start';
    let n = 0;
    const keepWriting = () => {
      otherDeviceWrites({ completedModules: [`x${n}`], quizScores: {}, marks: { [`x${n}`]: { d: 1, t: ++n } } });
      cloud.afterRead = keepWriting;
    };
    cloud.afterRead = keepWriting;

    const merged = await pullMergePush(client(), 'u1', KEY, { completedModules: ['a'], quizScores: {}, marks: { a: { d: 1, t: 60 } } });
    cloud.afterRead = null;

    expect(merged).toBeNull();
    expect(cloud.writes).toBe(0);
  });
});
