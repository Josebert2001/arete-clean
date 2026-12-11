import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { usePageTitle } from '../../utils/usePageTitle';
import { BADGE_CLAIM, BADGE_MEANS, BADGE_DOES_NOT_MEAN, BADGE_ID_RE } from '../../data/securebuild/badge';
import { SbLoading, SbPage } from '../../components/securebuild/SbUi';

const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// /securebuild/verify/:id — public. Where an embedded badge leads: what was
// checked, when, and what the badge does and does not mean.
export default function SecureBuildVerify() {
  const { id } = useParams();
  const [state, setState] = useState({ status: 'loading', badge: null });
  usePageTitle('SecureBuild badge check');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!BADGE_ID_RE.test(id ?? '')) { setState({ status: 'missing', badge: null }); return; }
      if (!supabase) { setState({ status: 'error', badge: null }); return; }
      const { data, error } = await supabase
        .from('sb_badges_public')
        .select('id, grade, host, project_name, issued_at, expires_at, current')
        .eq('id', id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        console.error('SecureBuild badge lookup failed:', error.message);
        setState({ status: 'error', badge: null });
        return;
      }
      setState({ status: data ? 'ready' : 'missing', badge: data });
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (state.status === 'loading') return <SbLoading />;
  const { badge } = state;

  return (
    <SbPage>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">SecureBuild badge check</p>
      {state.status === 'error' && <p className="text-rust" role="alert">Could not look this badge up. Check your connection and try again.</p>}
      {state.status === 'missing' && (
        <div className="bg-paper border border-coffee-200 rounded-2xl p-6 mb-6">
          <ShieldOff size={28} className="text-coffee-500 mb-3" aria-hidden="true" />
          <h1 className="display-heading text-2xl text-ink mb-2">No public badge here</h1>
          <p className="text-coffee-700">This badge does not exist, or its owner has stopped showing it publicly. Treat any badge that links here as unverified.</p>
        </div>
      )}
      {badge && (
        <div className={`border rounded-2xl p-6 mb-6 ${badge.current ? 'bg-moss/5 border-moss/30' : 'bg-paper border-coffee-200'}`}>
          {badge.current
            ? <ShieldCheck size={28} className="text-moss mb-3" aria-hidden="true" />
            : <ShieldOff size={28} className="text-coffee-500 mb-3" aria-hidden="true" />}
          <h1 className="display-heading text-2xl sm:text-3xl text-ink mb-2 break-words">{badge.project_name}</h1>
          <p className="text-coffee-700 mb-4 break-all">{badge.host}</p>
          {badge.current ? (
            <p className="text-ink font-semibold mb-1">{BADGE_CLAIM} — grade {badge.grade}.</p>
          ) : (
            <p className="text-ink font-semibold mb-1">This badge has expired. The checks are more than 90 days old.</p>
          )}
          <p className="text-sm text-coffee-700">Checked {day(badge.issued_at)} · {badge.current ? 'valid until' : 'expired'} {day(badge.expires_at)}</p>
        </div>
      )}

      <section aria-labelledby="sb-badge-means" className="mb-6">
        <h2 id="sb-badge-means" className="font-display text-xl font-bold text-ink mb-3">What a SecureBuild badge means</h2>
        <ul className="list-disc pl-5 space-y-2 text-coffee-700">{BADGE_MEANS.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <section aria-labelledby="sb-badge-not" className="mb-6">
        <h2 id="sb-badge-not" className="font-display text-xl font-bold text-ink mb-3">What it does not mean</h2>
        <ul className="list-disc pl-5 space-y-2 text-coffee-700">{BADGE_DOES_NOT_MEAN.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <a href="/securebuild" className="btn-ghost text-sm">About SecureBuild</a>
    </SbPage>
  );
}
