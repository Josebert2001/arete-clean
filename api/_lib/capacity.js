// Daily housekeeping and an early warning before a free-plan limit is reached.
// Called by the cron. Never throws: a failure here must not stop the clean-up
// of leftover uploads.

import { nearLimits } from '../../src/data/capacity.js';
import { captureApiError } from './sentry.js';

export async function runCapacityCheck(db) {
  try {
    const pruned = await db.rpc('prune_usage_records');
    if (pruned.error) console.error('capacity: pruning failed:', pruned.error.message);
    const { data, error } = await db.rpc('app_capacity');
    if (error) {
      console.error('capacity: reading failed:', error.message);
      return;
    }
    const near = nearLimits(data);
    if (near.length === 0) return;
    const text = near.map(({ name, share }) => `${name} ${Math.round(share * 100)}%`).join(', ');
    console.error(`capacity: close to a Supabase free-plan limit: ${text}`);
    await captureApiError(new Error(`Close to a Supabase free-plan limit: ${text}`), { route: 'capacity' });
  } catch (err) {
    console.error('capacity: check failed:', err);
  }
}
