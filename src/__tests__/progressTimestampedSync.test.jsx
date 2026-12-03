import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { mergeProgress, progressFingerprint, sanitizeProgress, useProgress } from '../components/useProgress';

// An in-memory user_progress table standing in for Supabase, so two "devices"
// can be played out against one cloud row.
const cloud = vi.hoisted(() => ({ rows: {}, writes: 0, failWrites: false }));

vi.mock('../lib/supabase', () => {
  const table = () => {
    const filters = {};
    const query = {
      select: () => query,
      eq: (col, val) => { filters[col] = val; return query; },
      maybeSingle: async () => {
        const row = cloud.rows[`${filters.user_id}:${filters.storage_key}`];
        return { data: row ? { progress: structuredClone(row) } : null, error: null };
      },
      upsert: async (row) => {
        if (cloud.failWrites) return { error: { message: 'offline' } };
        cloud.writes += 1;
        cloud.rows[`${row.user_id}:${row.storage_key}`] = structuredClone(row.progress);
        return { error: null };
      },
    };
    return query;
  };
  return { supabase: { from: () => table() } };
});

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const KEY = 'siwes-checklist-v1';
const row = () => cloud.rows[`u1:${KEY}`];
const opts = { timestamped: true };
const WAIT = { timeout: 3000 };

beforeEach(() => {
  localStorage.clear();
  cloud.rows = {};
  cloud.writes = 0;
  cloud.failWrites = false;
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
    cloud.rows[`u1:${KEY}`] = { completedModules: ['b'], quizScores: {}, marks: { b: { d: 1, t: Date.now() } } };

    act(() => result.current.markComplete('a'));
    await waitFor(() => expect(row().completedModules.sort()).toEqual(['a', 'b']), WAIT);
    await waitFor(() => expect(result.current.isComplete('b')).toBe(true), WAIT);
  });

  it('coming back to the tab picks up the other device\'s changes', async () => {
    const { result } = renderHook(() => useProgress(KEY, opts));
    await new Promise(r => setTimeout(r, 50));
    cloud.rows[`u1:${KEY}`] = { completedModules: ['c'], quizScores: {}, marks: { c: { d: 1, t: Date.now() } } };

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
});
