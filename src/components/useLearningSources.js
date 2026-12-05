import { useMemo } from 'react';
import { useProgress } from './useProgress';
import { CAREER_PATHWAYS_STORAGE_KEY, SECURITY_PROGRESS_KEY } from '../data/careerPathways';
import { LINUX_LABS_STORAGE_KEY } from '../data/linuxLabs';

/**
 * The three progress records a career pathway is built from: Security rooms
 * solved, Linux labs finished, and the learner's own ticks on reading,
 * practice and project steps. Each stays in its own `user_progress` row (via
 * useProgress), so the track dashboards and the tutor see the shapes they
 * always have.
 */
export function useLearningSources() {
  const security = useProgress(SECURITY_PROGRESS_KEY);
  const labs = useProgress(LINUX_LABS_STORAGE_KEY);
  const ticks = useProgress(CAREER_PATHWAYS_STORAGE_KEY, { timestamped: true });

  const sources = useMemo(() => ({
    rooms: new Set(security.progress.completedModules),
    labs: new Set(labs.progress.completedModules),
    ticks: new Set(ticks.progress.completedModules),
  }), [security.progress, labs.progress, ticks.progress]);

  const toggleTick = (key) => (ticks.isComplete(key) ? ticks.markIncomplete(key) : ticks.markComplete(key));

  return { sources, toggleTick };
}
