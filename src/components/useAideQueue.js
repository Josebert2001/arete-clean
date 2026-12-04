import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

/**
 * For an academic aide in term: how many uploads are waiting to become class
 * notes, and how many files in their courses have open reports
 * (class_notes_queue_summary, migration 20261203060000). Two numbers, no rows,
 * so the navbar can afford to ask.
 *
 * Asked again on every route change, which is when an aide comes back from
 * /aide or from a course page where they just uploaded. Returns null when not
 * asked (not an aide), before the answer, and on any failure — including the
 * migration not being applied yet — so the menu simply shows no count.
 */
export function useAideQueue(active) {
  const { pathname } = useLocation();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (!active || !supabase) return undefined;
    let current = true;
    (async () => {
      try {
        const { data, error } = await supabase.rpc('class_notes_queue_summary');
        if (!current) return;
        const row = Array.isArray(data) ? data[0] : data;
        setSummary(error || !row ? null : { waiting: Number(row.waiting) || 0, reported: Number(row.reported) || 0 });
      } catch {
        if (current) setSummary(null);
      }
    })();
    return () => { current = false; };
  }, [active, pathname]);

  return active ? summary : null;
}
