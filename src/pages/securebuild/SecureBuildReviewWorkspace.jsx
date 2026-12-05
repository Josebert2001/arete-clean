import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePageTitle } from '../../utils/usePageTitle';
import {
  materialSections, REVIEW_TEMPLATE, SUMMARY_MIN, SUMMARY_MAX, BODY_MIN, BODY_MAX, REVIEW_DISCLAIMER,
} from '../../data/securebuild/auditorProgramme';
import { PROJECT_TYPES, PROJECT_CATEGORIES } from '../../data/securebuild/profileQuestions';
import { sbRpc } from '../../components/securebuild/useAuditorProgramme';
import { SbLoading, SbPage, INPUT_CLASS, LABEL_CLASS } from '../../components/securebuild/SbUi';

const label = (list, v) => list.find((x) => x.value === v)?.label ?? v;

// /securebuild/auditors/reviews/:id — the shared material and the review form.
// The database answers only to the auditor holding a live claim.
export default function SecureBuildReviewWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', material: null, error: '' });
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState(REVIEW_TEMPLATE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  usePageTitle('Student review — SecureBuild');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await sbRpc('sb_review_material', { p_request: id });
      if (cancelled) return;
      if (r.error) { setState({ status: 'error', material: null, error: r.error }); return; }
      // Sent back by an admin: pick up the draft where it was left.
      const draft = r.data?.draft;
      if (typeof draft?.summary === 'string') setSummary(draft.summary);
      if (typeof draft?.body === 'string') setBody(draft.body);
      setState({ status: 'ready', material: r.data, error: '' });
    })();
    return () => { cancelled = true; };
  }, [id]);

  const back = { to: '/securebuild/auditors', label: 'Student Auditor programme' };
  if (state.status === 'loading') return <SbLoading />;
  if (state.status === 'error') {
    return <SbPage back={back}><p className="text-coffee-700" role="alert">{state.error === 'Unknown review.' ? 'This review is not yours, or your claim has lapsed.' : state.error}</p></SbPage>;
  }

  const { material } = state;
  const sections = materialSections(material);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await sbRpc('sb_submit_review', { p_request: id, p_summary: summary, p_body: body });
    setBusy(false);
    if (r.error) setError(r.error); else navigate('/securebuild/auditors');
  };
  const release = async () => {
    const r = await sbRpc('sb_release_review', { p_request: id });
    if (r.error) setError(r.error); else navigate('/securebuild/auditors');
  };

  return (
    <SbPage back={back}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">Student review</p>
      <h1 className="display-heading text-3xl text-ink mb-2">{label(PROJECT_TYPES, material.project?.type)} · {label(PROJECT_CATEGORIES, material.project?.category)}</h1>
      <p className="text-sm text-coffee-700 mb-5">Everything the builder chose to share is below. Review it from here only — never visit, scan, test or sign in to their product, even if you work out what it is.</p>
      {material.draft?.admin_note && (
        <div className="bg-cream border border-rust/40 rounded-xl p-4 mb-5" role="note">
          <p className="text-sm font-medium text-ink">An admin sent this review back</p>
          <p className="text-sm text-coffee-800 mt-1 whitespace-pre-line break-words">{material.draft.admin_note}</p>
          <p className="text-xs text-coffee-600 mt-2">Your draft is in the form below. Change it and submit again.</p>
        </div>
      )}

      {sections.length === 0 && <p className="text-sm text-coffee-600 mb-5">The builder shared parts they have not filled in yet. Say so in your review.</p>}
      {sections.map((s) => (
        <section key={s.key} aria-labelledby={`sb-mat-${s.key}`} className="bg-paper border border-coffee-200 rounded-2xl p-5 mb-4">
          <h2 id={`sb-mat-${s.key}`} className="font-display text-lg font-bold text-ink mb-3">{s.title}</h2>
          {s.rows.length === 0 ? <p className="text-sm text-coffee-600">{s.empty}</p> : (
            <ul className="space-y-2 text-sm">
              {s.rows.map((row, i) => (
                <li key={`${row.label}-${i}`} className="border-b border-coffee-100 pb-2 last:border-0">
                  <span className="text-ink">{row.label}</span>{row.value && <span className="text-coffee-600"> — {row.value}</span>}
                  {row.detail && <span className="block text-xs text-coffee-600 break-words whitespace-pre-line mt-0.5">{row.detail}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <form onSubmit={submit} className="bg-paper border border-coffee-200 rounded-2xl p-5 mt-6">
        <h2 className="font-display text-xl font-bold text-ink mb-3">Your review</h2>
        <label htmlFor="sb-rev-summary" className={LABEL_CLASS}>In two or three sentences: how is it doing, and what matters most?</label>
        <textarea id="sb-rev-summary" rows={3} maxLength={SUMMARY_MAX} value={summary} onChange={(e) => setSummary(e.target.value)} className={`${INPUT_CLASS} mb-4`} />
        <label htmlFor="sb-rev-body" className={LABEL_CLASS}>The review ({body.trim().length}/{BODY_MAX})</label>
        <textarea id="sb-rev-body" rows={16} maxLength={BODY_MAX} value={body} onChange={(e) => setBody(e.target.value)} className={`${INPUT_CLASS} font-mono text-xs mb-3`} />
        <p className="text-xs text-coffee-600 mb-4">The builder sees this with the note: “{REVIEW_DISCLAIMER}”</p>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn-primary text-sm" disabled={busy || summary.trim().length < SUMMARY_MIN || body.trim().length < BODY_MIN}>
            {busy ? 'Sending…' : 'Submit the review'}
          </button>
          <button type="button" className="btn-ghost text-sm" onClick={release}>Give it back to the queue</button>
        </div>
        {error && <p className="text-sm text-rust mt-3" role="alert">{error}</p>}
      </form>
    </SbPage>
  );
}
