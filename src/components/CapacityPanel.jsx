import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { AI_DAILY_BUDGET, FREE_PLAN_BYTES, WARN_AT } from '../data/capacity';

const mb = (bytes) => `${(bytes / (1024 * 1024)).toLocaleString('en-NG', { maximumFractionDigits: 0 })} MB`;

/**
 * "Room left" on /admin: how close the database and uploads are to Supabase's
 * free-plan sizes, and how much of the shared AI allowance is going. Data
 * transfer and Vercel usage are not readable from here, hence the links.
 */
export default function CapacityPanel() {
  const [state, setState] = useState({ status: 'loading', data: null });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next;
      try {
        const { data, error } = await supabase.rpc('admin_app_capacity');
        const missing = error?.code === 'PGRST202' || error?.code === '42883';
        next = missing ? { status: 'missing', data: null }
          : error || !data ? { status: 'error', data: null } : { status: 'ready', data };
      } catch {
        next = { status: 'error', data: null };
      }
      if (!cancelled) setState(next);
    })();
    return () => { cancelled = true; };
  }, []);

  const { status, data } = state;
  const rows = data ? [
    { label: 'Database', share: data.database_bytes / FREE_PLAN_BYTES.database, text: `${mb(data.database_bytes)} of ${mb(FREE_PLAN_BYTES.database)}` },
    { label: 'Uploaded files', share: data.storage_bytes / FREE_PLAN_BYTES.storage, text: `${mb(data.storage_bytes)} of ${mb(FREE_PLAN_BYTES.storage)}` },
  ] : [];

  return (
    <section aria-labelledby="capacity-heading" className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 id="capacity-heading" className="font-display text-xl font-bold text-ink">Room left</h2>
      {status === 'loading' && <Loader2 className="mt-3 h-5 w-5 animate-spin text-coffee-500" />}
      {status === 'error' && <p role="status" className="mt-2 text-sm text-rust">Could not read the usage figures. Please reload.</p>}
      {status === 'missing' && <p role="status" className="mt-2 text-sm text-coffee-700">
        Apply <code>20261222050000_shared_usage_limits.sql</code> in the Supabase SQL editor to see this.
      </p>}
      {status === 'ready' && <>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          {rows.map((r) => <div key={r.label}>
            <dt className="text-xs text-coffee-600">{r.label}</dt>
            <dd className="font-mono text-sm text-ink">{r.text}</dd>
            {r.share >= WARN_AT && <dd className="mt-1 text-xs font-medium text-rust">
              {Math.round(r.share * 100)}% of the free plan. Free up space or upgrade before it fills.
            </dd>}
          </div>)}
          <div>
            <dt className="text-xs text-coffee-600">AI requests today, all students</dt>
            <dd className="font-mono text-sm text-ink">{data.ai_today}</dd>
            <dd className="mt-1 text-xs text-coffee-600">Busiest day this week: {data.ai_busiest_7d}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-coffee-600">
          Unless changed in Vercel, AI moves to a cheaper model after {AI_DAILY_BUDGET.strong} requests a day
          and stops at {AI_DAILY_BUDGET.total}. Sizes are compared with Supabase&apos;s free plan. Data transfer
          is only shown by{' '}
          <a className="underline hover:text-ink" href="https://supabase.com/dashboard/org/_/usage" target="_blank" rel="noreferrer">Supabase</a> and{' '}
          <a className="underline hover:text-ink" href="https://vercel.com/dashboard/usage" target="_blank" rel="noreferrer">Vercel</a>.
        </p>
      </>}
    </section>
  );
}
