import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { UserCheck } from 'lucide-react';
import {
  SHARE_OPTIONS, NEVER_SHARED, REVIEW_DISCLAIMER, STATUS_LABEL, reviewPrice, sharesSomething, CLAIM_DAYS,
} from '../../data/securebuild/auditorProgramme';
import { formatNaira } from '../../data/plans';
import { REFUND_UNDELIVERED_DAYS } from '../../data/securebuild/reviewTerms';
import { callSecureBuild } from './useSecureBuild';
import { useReviewRequests, sbRpc } from './useAuditorProgramme';

const LIVE = ['awaiting_payment', 'open', 'claimed', 'held'];

function RequestForm({ projectId, onDone }) {
  const [shares, setShares] = useState(() => Object.fromEntries(SHARE_OPTIONS.map((o) => [o.key, true])));
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const price = reviewPrice();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await callSecureBuild('reviews', { op: 'request', projectId, shares, consent });
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    if (r.authorizationUrl) { window.location.assign(r.authorizationUrl); return; }
    onDone();
  };

  return (
    <form onSubmit={submit}>
      <fieldset className="mb-3">
        <legend className="text-sm font-medium text-ink mb-2">What the student auditor may read</legend>
        <div className="space-y-2">
          {SHARE_OPTIONS.map((o) => (
            <div key={o.key} className="flex items-start gap-2">
              <input id={`sb-share-${o.key}`} type="checkbox" className="mt-1 h-4 w-4 accent-moss" checked={shares[o.key]}
                onChange={(e) => setShares((s) => ({ ...s, [o.key]: e.target.checked }))} />
              <label htmlFor={`sb-share-${o.key}`} className="text-sm text-coffee-800">
                {o.label}<span className="block text-xs text-coffee-600">{o.hint}</span>
              </label>
            </div>
          ))}
        </div>
      </fieldset>
      <p className="text-xs text-coffee-600 mb-3">{NEVER_SHARED}</p>
      <div className="flex items-start gap-2 mb-3">
        <input id="sb-review-consent" type="checkbox" className="mt-1 h-4 w-4 accent-moss" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <label htmlFor="sb-review-consent" className="text-sm text-coffee-800">
          I agree to share the parts I ticked with one approved Areté student auditor, who has promised to keep them confidential and never to access my product.
        </label>
      </div>
      <p className="text-sm text-coffee-700 mb-3">
        {price.free ? 'Free while the programme is in its pilot.' : `${formatNaira(price.priceKobo)}, paid once through Paystack.`}
      </p>
      {!price.free && (
        <p className="text-xs text-coffee-600 mb-3">
          Full refund if you ask us to cancel before a reviewer picks it up, or if no review reaches you within {REFUND_UNDELIVERED_DAYS} days.
          See <Link to="/terms" className="underline underline-offset-2">section 9 of the Terms</Link> for the full refund policy.
        </p>
      )}
      <button type="submit" className="btn-primary text-sm" disabled={busy || !consent || !sharesSomething(shares)}>
        <UserCheck size={16} aria-hidden="true" /> {busy ? 'Sending…' : price.free ? 'Ask for a student review' : 'Continue to payment'}
      </button>
      {error && <p className="text-sm text-rust mt-3" role="alert">{error}</p>}
    </form>
  );
}

// The project page's "Student review" section.
export default function ReviewRequestPanel({ project }) {
  const { status, requests, reload } = useReviewRequests(project.id);
  const [params, setParams] = useSearchParams();
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const verified = useRef(false);

  // Back from Paystack with ?reference=sbrev_…: settle it, then tidy the URL.
  const reference = params.get('reference');
  useEffect(() => {
    if (!reference?.startsWith('sbrev_') || verified.current) return;
    verified.current = true;
    (async () => {
      const r = await callSecureBuild('reviews', { op: 'verify', reference });
      if (r.error) setError(r.error);
      else if (r.status === 'paid') setMessage('Payment received. Your request is now waiting for a student auditor.');
      else if (r.status === 'pending') setMessage('Paystack has not confirmed the payment yet. Refresh in a minute.');
      // Money was taken but the request could not be opened: say so plainly, so
      // nobody pays a second time.
      else if (r.status === 'cancelled') setError('Paystack took your payment, but this request had already been cancelled, so it was not opened. Please do not pay again — you will get the money back under the refund policy in section 9 of the Terms, which also has our contact details.');
      else if (r.status === 'mismatch') setError('Paystack confirmed a payment that does not match the review price, so the request was not opened. Please do not pay again — contact us (details at the end of the Terms) with your payment reference and we will sort it out or refund you.');
      else if (r.status === 'failed') setError('The payment did not go through. You can try again below.');
      else setError('We could not find that payment. If money left your account, do not pay again — contact us (details at the end of the Terms) with your payment reference.');
      const next = new URLSearchParams(params);
      next.delete('reference');
      next.delete('trxref');
      setParams(next, { replace: true });
      reload();
    })();
  }, [reference, params, setParams, reload]);

  if (status === 'loading') return <p className="text-sm text-coffee-600">Loading…</p>;
  if (status === 'not_set_up') return <p className="text-sm text-coffee-700">The Student Auditor programme is not set up on this server yet.</p>;
  if (status === 'error') return <p className="text-sm text-rust" role="alert">Could not load your review requests.</p>;

  const live = requests.find((r) => LIVE.includes(r.status));
  const done = requests.find((r) => r.status === 'submitted');

  const act = async (fn) => {
    setError('');
    const r = await fn();
    if (r.error) setError(r.error); else reload();
  };

  return (
    <div>
      {message && <p className="text-sm text-moss mb-3" role="status">{message}</p>}
      {live ? (
        <div className="bg-cream border border-coffee-200 rounded-xl p-4 mb-4">
          <p className="text-sm font-medium text-ink">{STATUS_LABEL[live.status]}</p>
          <p className="text-xs text-coffee-600 mt-1">
            Shared: {SHARE_OPTIONS.filter((o) => live[o.key]).map((o) => o.label.replace(/^My /, '')).join('; ')}.
            {live.status === 'claimed' && ` Reviews are due within ${CLAIM_DAYS} days of being picked up.`}
          </p>
          {live.status === 'open' && live.paid_at && (
            <p className="text-xs text-coffee-600 mt-1">
              Changed your mind? Until a reviewer picks it up you can have it cancelled and refunded in full — email us with your payment
              reference (contact details are at the end of the <Link to="/terms" className="underline underline-offset-2">Terms</Link>).
            </p>
          )}
          <div className="flex flex-wrap gap-3 mt-3">
            {live.status === 'awaiting_payment' && (
              <button type="button" className="btn-primary text-sm" onClick={() => act(async () => {
                const r = await callSecureBuild('reviews', { op: 'pay', requestId: live.id });
                if (r.authorizationUrl) window.location.assign(r.authorizationUrl);
                return r;
              })}>Pay now</button>
            )}
            {(live.status === 'awaiting_payment' || (live.status === 'open' && !live.paid_at)) && (
              <button type="button" className="btn-ghost text-sm" onClick={() => act(() => sbRpc('sb_cancel_review', { p_request: live.id }))}>Cancel the request</button>
            )}
          </div>
        </div>
      ) : (
        (!done || asking) ? <RequestForm projectId={project.id} onDone={() => { setAsking(false); reload(); }} /> : (
          <button type="button" className="btn-ghost text-sm mb-4" onClick={() => setAsking(true)}>Ask for another review</button>
        )
      )}
      {done && (
        <article aria-labelledby="sb-review-done" className="border-t border-coffee-200 pt-4 mt-4">
          <h3 id="sb-review-done" className="font-medium text-ink mb-1">Your student review</h3>
          <p className="text-xs text-coffee-600 mb-3">Written {new Date(done.submitted_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })} by an approved Areté student auditor.</p>
          <p className="text-sm text-ink font-medium mb-2 whitespace-pre-line">{done.review_summary}</p>
          <div className="text-sm text-coffee-800 whitespace-pre-line break-words">{done.review_body}</div>
          <p className="text-xs text-coffee-600 mt-3">{REVIEW_DISCLAIMER}</p>
        </article>
      )}
      {error && <p className="text-sm text-rust mt-3" role="alert">{error}</p>}
    </div>
  );
}
