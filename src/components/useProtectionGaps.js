import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

/**
 * For an admin: how many protections are off because their database migration
 * is missing, so the Admin link can say so on every page. Several of them give
 * no other sign, and the list on /admin only helps someone who opens it.
 *
 * Returns a LinkBadge ({ count, label }) or null. A database without the check
 * itself counts as one, since nothing can then say what is missing. A failed
 * request shows nothing. Asked again on each route change, which is when an
 * admin comes back from applying one. The manifest is loaded only for admins:
 * the navbar is on every student's page.
 */
export function useProtectionGaps(active) {
  const { pathname } = useLocation();
  const [badge, setBadge] = useState(null);

  useEffect(() => {
    if (!active || !supabase) return undefined;
    let current = true;
    (async () => {
      try {
        const { loadSchemaStatus, isGap } = await import('../utils/schemaStatus');
        const { status, rows } = await loadSchemaStatus(supabase);
        if (!current) return;
        const gaps = rows.filter((r) => isGap(r) && r.risk === 'security').length;
        if (status === 'needs-setup') setBadge({ count: 1, label: 'database check not set up' });
        else if (gaps > 0) setBadge({ count: gaps, label: `${gaps} ${gaps === 1 ? 'protection' : 'protections'} off` });
        else setBadge(null);
      } catch {
        // The chunk did not load (offline, or a release in between).
        if (current) setBadge(null);
      }
    })();
    return () => { current = false; };
  }, [active, pathname]);

  return active ? badge : null;
}
