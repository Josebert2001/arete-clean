import { useState } from 'react';
import { CheckCircle2, TriangleAlert } from 'lucide-react';
import { monitoringEnabled, sendTestAlert } from '../lib/sentry';

/**
 * "Error alerts" on /admin. Monitoring is a silent no-op when its key is
 * missing, and it stayed off on the live site for months without anyone being
 * told, so this says which it is and lets an admin prove an alert arrives.
 */
export default function MonitoringStatus() {
  const on = monitoringEnabled();
  const [test, setTest] = useState('idle');

  const send = async () => {
    setTest('sending');
    try {
      setTest(await sendTestAlert() ? 'sent' : 'failed');
    } catch {
      setTest('failed');
    }
  };

  return (
    <section aria-labelledby="monitoring-heading" className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="monitoring-heading" className="font-display text-xl font-bold text-ink">Error alerts</h2>
        {on && <button type="button" onClick={send} disabled={test === 'sending'}
          className="text-xs font-medium text-coffee-700 underline hover:text-ink disabled:opacity-50">Send a test alert</button>}
      </div>
      {on
        ? <p className="mt-2 flex items-center gap-2 text-sm text-moss">
          <CheckCircle2 size={16} aria-hidden="true" /> On: crashes in students’ browsers are reported to Sentry.
        </p>
        : <p className="mt-2 flex items-center gap-2 text-sm text-rust">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>Off: nobody is told when the app breaks for a student. Set <code>VITE_SENTRY_DSN</code> and <code>SENTRY_DSN</code> in Vercel, then redeploy.</span>
        </p>}
      <p role="status" className="mt-1 text-xs text-coffee-600">
        {test === 'sending' && 'Sending…'}
        {test === 'sent' && 'Sent. It should appear in Sentry, and in your email, within a few minutes.'}
        {test === 'failed' && 'The alert did not leave this browser. An ad blocker can stop it; otherwise check the key in Vercel.'}
      </p>
    </section>
  );
}
