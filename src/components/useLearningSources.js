import { useMemo } from 'react';
import { useProgress } from './useProgress';
import { CAREER_PATHWAYS_STORAGE_KEY, SECURITY_PROGRESS_KEY } from '../data/careerPathways';
import { LINUX_LABS_STORAGE_KEY } from '../data/linuxLabs';
import { trackMeta } from '../data/trackMeta';

/**
 * The progress records a career pathway is built from: Security rooms solved,
 * Linux labs finished, coding-track modules finished, and the learner's own
 * ticks on reading, practice and project steps. Each stays in its own `user_progress` row (via
 * useProgress), so the track dashboards and the tutor see the shapes they
 * always have.
 */
export function useLearningSources() {
  const security = useProgress(SECURITY_PROGRESS_KEY);
  const labs = useProgress(LINUX_LABS_STORAGE_KEY);
  const ticks = useProgress(CAREER_PATHWAYS_STORAGE_KEY, { timestamped: true });
  // One hook per coding track, called unconditionally (hooks must not be in a loop over data).
  const java = useProgress(trackMeta.java.storageKey);
  const python = useProgress(trackMeta.python.storageKey);
  const c = useProgress(trackMeta.c.storageKey);

  const sources = useMemo(() => ({
    rooms: new Set(security.progress.completedModules),
    labs: new Set(labs.progress.completedModules),
    ticks: new Set(ticks.progress.completedModules),
    modules: {
      java: new Set(java.progress.completedModules),
      python: new Set(python.progress.completedModules),
      c: new Set(c.progress.completedModules),
    },
  }), [security.progress, labs.progress, ticks.progress, java.progress, python.progress, c.progress]);

  const toggleTick = (key) => (ticks.isComplete(key) ? ticks.markIncomplete(key) : ticks.markComplete(key));

  return { sources, toggleTick };
}
