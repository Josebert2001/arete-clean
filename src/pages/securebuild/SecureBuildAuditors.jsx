import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, ShieldCheck } from 'lucide-react';
import { usePageTitle } from '../../utils/usePageTitle';
import {
  AUDITOR_MIN_ROOMS, AUDITOR_COMMITMENTS, CLAIM_DAYS, MAX_LIVE_CLAIMS, MOTIVATION_MIN, MOTIVATION_MAX, HELD_FIRST_REVIEWS,
  reviewPrice, auditorPayoutKobo, auditorSharePercent,
} from '../../data/securebuild/auditorProgramme';
import { PROJECT_TYPES, PROJECT_CATEGORIES } from '../../data/securebuild/profileQuestions';
import { SECUREBUILD_REVIEW, formatNaira } from '../../data/plans';
import { useAuditorHome, sbRpc } from '../../components/securebuild/useAuditorProgramme';
import { SbLoading, SbPage, INPUT_CLASS, LABEL_CLASS } from '../../components/securebuild/SbUi';

const label = (list, v) => list.find((x) => x.value === v)?.label ?? v;
const day = (d) => (d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '');

function ApplyForm({ onDone }) {
  const [motivation, setMotivation] = useState('');
  const [ticks, setTicks] = useState(() => AUDITOR_COMMITMENTS.map(() => false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const all = ticks.every(Boolean);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await sbRpc('sb_apply_auditor', { p_motivation: motivation, p_agreed: all });
    setBusy(false);
    if (r.error) setError(r.error); else onDone();
  };
  return (
    <form onSubmit={submit} className="bg-paper border border-coffee-200 rounded-2xl p-5">
      <h2 className="font-display text-xl font-bold text-ink mb-3">Apply</h2>
      <label htmlFor="sb-aud-motivation" className={LABEL_CLASS}>Why do you want to review, and what have you learned so far?</label>
      <textarea id="sb-aud-motivation" rows={4} maxLength={MOTIVATION_MAX} value={motivation} onChange={(e) => setMotivation(e.target.value)} className={`${INPUT_CLASS} mb-4`} />
      <fieldset className="mb-4">
        <legend className="text-sm font-medium text-ink mb-2">I promise that:</legend>
        <div className="space-y-2">
          {AUDITOR_COMMITMENTS.map((c, i) => (
            <div key={c} className="flex items-start gap-2">
              <input id={`sb-aud-c${i}`} type="checkbox" className="mt-1 h-4 w-4 accent-moss" checked={ticks[i]}
                onChange={(e) => setTicks((t) => t.map((v, j) => (j === i ? e.target.checked : v)))} />
              <label htmlFor={`sb-aud-c${i}`} className="text-sm text-coffee-800">{c}</label>
            </div>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn-primary text-sm" disabled={busy || !all || motivation.trim().length < MOTIVATION_MIN}>
        {busy ? 'Sending…' : 'Send my application'}
      </button>
      {error && <p className="text-sm text-rust mt-3" role="alert">{error}</p>}
    </form>
  );
}

// What an auditor earns, read from plans.js so the page cannot promise a number
// the admin panel does not prefill.
function payLine() {
  const price = reviewPrice();
  const owed = auditorPayoutKobo(price.priceKobo);
  if (price.free || !owed) {
    const planned = auditorPayoutKobo(SECUREBUILD_REVIEW.plannedPriceKobo);
    return `Reviews are unpaid while the programme is in its pilot; each one counts towards your record.${planned ? ` When builders start paying, the plan is to pay you ${formatNaira(planned)} a review (${auditorSharePercent()}% of the ${formatNaira(SECUREBUILD_REVIEW.plannedPriceKobo)} price) by bank transfer — a plan, not yet a promise.` : ''}`;
  }
  return `For each paid review, Areté pays you ${formatNaira(owed)} — ${auditorSharePercent()}% of the ${formatNaira(price.priceKobo)} the builder pays — by bank transfer once the builder has your review. An admin asks for your bank details by email. Reviewing does not make you an Areté employee.`;
}

// /securebuild/auditors — the Student Auditor programme, for students.
export default function SecureBuildAuditors() {
  const home = useAuditorHome();
  const [error, setError] = useState('');
  usePageTitle('Student Auditor programme — SecureBuild');

  if (home.status === 'loading') return <SbLoading />;

  const claim = async (id) => {
    setError('');
    const r = await sbRpc('sb_claim_review', { p_request: id });
    if (r.error) setError(r.error); else home.reload();
  };

  const { auditor } = home;
  return (
    <SbPage back={{ to: '/securebuild/projects', label: 'SecureBuild' }}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2 flex items-center gap-2"><UserCheck size={14} aria-hidden="true" /> Student Auditor programme</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3">Review real products, safely</h1>
      <p className="text-coffee-700 leading-relaxed mb-4">
        Nigerian builders ask for a second pair of eyes on their SecureBuild results. As an approved student auditor you read only what they chose to share —
        their scan findings and their own checklist answers — and write a plain-English review: what to fix first and why. You never see their product’s
        name or address, and you never touch it. It is real practice for SIWES and your CV.
      </p>
      <ul className="text-sm text-coffee-700 list-disc pl-5 space-y-1 mb-6">
        <li>To apply: solve at least {AUDITOR_MIN_ROOMS} of the 18 <Link to="/tracks/security" className="underline underline-offset-2">Security rooms</Link>; an admin then reviews your application.</li>
        <li>Up to {MAX_LIVE_CLAIMS} reviews at a time, each due within {CLAIM_DAYS} days of picking it up.</li>
        <li>An admin reads your first {HELD_FIRST_REVIEWS} reviews before the builder sees them, and may send one back with a note.</li>
        <li>{payLine()}</li>
      </ul>

      {home.status === 'not_set_up' && <p className="text-coffee-700" role="status">The programme is not set up on this server yet.</p>}
      {home.status === 'error' && <p className="text-rust" role="alert">Could not load your auditor status. Please reload.</p>}

      {home.status === 'ready' && !auditor && <ApplyForm onDone={home.reload} />}
      {home.status === 'ready' && auditor?.status === 'applied' && (
        <p className="bg-cream border border-coffee-200 rounded-xl p-4 text-sm text-coffee-800" role="status">
          Your application from {day(auditor.applied_at)} is waiting for an admin ({auditor.rooms_solved} rooms solved). You will see the queue here once approved.
        </p>
      )}
      {home.status === 'ready' && auditor?.status === 'revoked' && (
        <p className="bg-cream border border-rust/40 rounded-xl p-4 text-sm text-coffee-800" role="status">Your auditor access has been withdrawn. Contact an Areté admin if you think this is a mistake.</p>
      )}

      {home.status === 'ready' && auditor?.status === 'approved' && (
        <>
          <p className="text-sm text-moss mb-5 flex items-center gap-2"><ShieldCheck size={16} aria-hidden="true" /> You are an approved SecureBuild student auditor.</p>
          <section aria-labelledby="sb-aud-mine" className="mb-6">
            <h2 id="sb-aud-mine" className="font-display text-xl font-bold text-ink mb-3">Your reviews</h2>
            {home.mine.length === 0 ? <p className="text-sm text-coffee-600">None yet.</p> : (
              <ul className="space-y-2">
                {home.mine.map((m) => (
                  <li key={m.id} className="bg-paper border border-coffee-200 rounded-xl p-4 text-sm flex flex-wrap items-center justify-between gap-3">
                    <span className="text-coffee-800">
                      {label(PROJECT_TYPES, m.project_type)} · {label(PROJECT_CATEGORIES, m.project_category)}
                      <span className="block text-xs text-coffee-600">
                        {m.status === 'submitted' ? `Sent to the builder ${day(m.submitted_at)}${m.paid_out_at ? ` · paid ${formatNaira(m.payout_kobo)}` : ''}`
                          : m.status === 'held' ? `Submitted ${day(m.submitted_at)} · an admin is reading it before the builder does`
                            : m.live ? `${m.admin_note ? 'Sent back' : 'Picked up'} ${day(m.claimed_at)}` : 'Lapsed — it went back to the queue'}
                      </span>
                      {m.status === 'claimed' && m.live && m.admin_note && (
                        <span className="block text-xs text-rust mt-1 whitespace-pre-line break-words">Admin’s note: {m.admin_note}</span>
                      )}
                    </span>
                    {m.status === 'claimed' && m.live && <Link to={`/securebuild/auditors/reviews/${m.id}`} className="btn-primary text-sm">Open</Link>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="sb-aud-open">
            <h2 id="sb-aud-open" className="font-display text-xl font-bold text-ink mb-3">Waiting for a reviewer</h2>
            {home.open.length === 0 ? <p className="text-sm text-coffee-600">Nothing waiting right now.</p> : (
              <ul className="space-y-2">
                {home.open.map((o) => (
                  <li key={o.id} className="bg-paper border border-coffee-200 rounded-xl p-4 text-sm flex flex-wrap items-center justify-between gap-3">
                    <span className="text-coffee-800">
                      {label(PROJECT_TYPES, o.project_type)} · {label(PROJECT_CATEGORIES, o.project_category)}{o.paid ? ' · paid review' : ' · pilot review'}
                      <span className="block text-xs text-coffee-600">
                        Shares: {[o.share_scan && 'scan', o.share_checklists && 'checklists', o.share_audit && 'audit', o.share_ndpa && 'NDPA'].filter(Boolean).join(', ')} · asked {day(o.created_at)}
                      </span>
                    </span>
                    <button type="button" className="btn-ghost text-sm" onClick={() => claim(o.id)}>Take this review</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      {error && <p className="text-sm text-rust mt-4" role="alert">{error}</p>}
    </SbPage>
  );
}
