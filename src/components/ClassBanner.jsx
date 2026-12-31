import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, HandHelping, MessageSquare } from 'lucide-react';

/**
 * Shown at the top of a room that is a task in one of the student's open
 * tutorial classes. Says plainly that the tutor sees this room's work, shows
 * the tutor's latest note, and carries the "I'm stuck" switch.
 *
 * `steps` is the room's mission steps ({ key, title }), so the tutor learns
 * where the student is stuck, not just that they are. `sees` and `anywhere`
 * reword it for a task that is not a room (the Linux Lab).
 */
export default function ClassBanner({
  klass, steps, stuck, onStuck, reportFailed,
  sees = 'your steps (read or ticked), quiz score and flag attempts on this room',
  anywhere = 'Somewhere in this room',
}) {
  const [stepKey, setStepKey] = useState('');
  const [busy, setBusy] = useState(false);
  const latest = klass.messages?.[0];
  const stuckTitle = stuck ? steps.find(step => step.key === stuck.step_key)?.title : null;

  const send = async (isStuck) => {
    setBusy(true);
    try {
      await onStuck(isStuck, isStuck ? (stepKey || null) : null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Your class" className="mb-8 rounded-xl border-2 border-ember/40 bg-ember/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wider text-coffee-600">Class task</p>
          <p className="font-display text-lg font-bold text-ink">{klass.title}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-coffee-700">
            <Eye size={14} className="shrink-0" />
            {klass.tutor} can see {sees} while the class is open.
          </p>
        </div>
        <Link to="/classroom" className="btn-ghost shrink-0 text-sm">All class tasks</Link>
      </div>

      {latest && (
        <p className="mt-3 flex gap-2 rounded-lg bg-paper px-3 py-2 text-sm text-ink">
          <MessageSquare size={15} className="mt-0.5 shrink-0 text-coffee-600" />
          <span>
            <span className="font-semibold">{latest.to_me ? 'To you: ' : 'To the class: '}</span>
            {latest.body}
          </span>
        </p>
      )}

      <div className="mt-4 border-t border-ember/20 pt-3">
        {stuck ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-ink">
              <HandHelping size={15} className="mr-1 inline text-ember" />
              Your tutor knows you're stuck{stuckTitle ? ` on “${stuckTitle}”` : ''}.
            </p>
            <button type="button" disabled={busy} onClick={() => send(false)} className="btn-ghost text-sm">
              I'm not stuck any more
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="stuck-step" className="block text-xs font-medium text-coffee-700">Stuck? Tell your tutor where</label>
              <select
                id="stuck-step"
                value={stepKey}
                onChange={event => setStepKey(event.target.value)}
                className="mt-1 max-w-[16rem] rounded-lg border border-coffee-200 bg-paper px-2 py-1.5 text-sm text-ink"
              >
                <option value="">{anywhere}</option>
                {steps.map(step => <option key={step.key} value={step.key}>{step.title}</option>)}
              </select>
            </div>
            <button type="button" disabled={busy} onClick={() => send(true)} className="btn-primary text-sm">
              <HandHelping size={15} /> I'm stuck
            </button>
          </div>
        )}
        {reportFailed && (
          <p role="status" className="mt-2 text-xs text-rust">
            Your last update did not reach your tutor. Check your connection; your own progress is still saved.
          </p>
        )}
      </div>
    </section>
  );
}
