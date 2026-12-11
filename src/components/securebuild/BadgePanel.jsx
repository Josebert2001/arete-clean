import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Copy, Check } from 'lucide-react';
import { SITE_URL } from '../../data/siteMeta';
import { BADGE_MAX_AGE_DAYS } from '../../data/securebuild/score';
import { badgeEmbed } from '../../data/securebuild/badge';
import { useBadges } from './useSecureBuild';
import { INPUT_CLASS, LABEL_CLASS } from './SbUi';

const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function CopyField({ id, label, value }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const copy = async () => {
    setError('');
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copy is blocked here — select the text and copy it.');
    }
  };
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS}>{label}</label>
      <div className="flex gap-2">
        <input id={id} readOnly value={value} className={`${INPUT_CLASS} font-mono text-xs`} onFocus={(e) => e.target.select()} />
        <button type="button" className="btn-ghost text-sm shrink-0" onClick={copy} aria-label={`Copy ${label}`}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </div>
      {error && <p className="text-xs text-rust mt-1" role="alert">{error}</p>}
    </div>
  );
}

// The project's latest badge: whether it may be shown, and how to embed it.
export default function BadgePanel({ projectId }) {
  const { status, badges, setPublic } = useBadges(projectId);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (status === 'loading') return <p className="text-sm text-coffee-600">Loading…</p>;
  if (status !== 'ready') return <p className="text-sm text-coffee-700">Badges are not available yet.</p>;

  const latest = badges[0];
  if (!latest) {
    return (
      <p className="text-sm text-coffee-700">
        Score grade B or better on a check of your <strong>verified live website</strong>, with every check finishing, and you can show a SecureBuild badge for {BADGE_MAX_AGE_DAYS} days.
        A code-only check cannot earn one, and a later site check that scores lower ends it early.
      </p>
    );
  }

  const isCurrent = (b) => new Date(b.expires_at) > new Date();
  const current = isCurrent(latest);
  const embed = badgeEmbed(SITE_URL, latest.id);
  // Earlier badges someone made public keep their own link working; list them
  // so they can still be taken down once a newer one exists.
  const olderPublic = badges.slice(1).filter((b) => b.public && isCurrent(b));

  const change = async (id, isPublic) => {
    setSaving(true);
    setError('');
    const err = await setPublic(id, isPublic);
    setSaving(false);
    if (err) setError(err);
  };
  const toggle = (e) => change(latest.id, e.target.checked);

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <Award size={22} className={current ? 'text-moss shrink-0' : 'text-coffee-500 shrink-0'} aria-hidden="true" />
        <p className="text-sm text-coffee-700">
          <span className="font-semibold text-ink">Grade {latest.grade}</span> for {latest.host}, checked {day(latest.issued_at)}.{' '}
          {current ? `Valid until ${day(latest.expires_at)}.` : 'Expired — run a new check to renew it.'}
        </p>
      </div>

      {current && (
        <label htmlFor="sb-badge-public" className="flex items-start gap-3 text-sm text-coffee-700 cursor-pointer">
          <input id="sb-badge-public" type="checkbox" className="mt-0.5" checked={latest.public} disabled={saving} onChange={toggle} />
          <span>Show this badge publicly. Anyone with the link sees the project name, the website, the grade and the dates — never your findings.</span>
        </label>
      )}
      {error && <p className="text-sm text-rust" role="alert">{error}</p>}

      {olderPublic.length > 0 && (
        <div className="text-sm text-coffee-700">
          <p className="mb-2">Earlier badges that are still public:</p>
          <ul className="space-y-2">
            {olderPublic.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3">
                <span>Grade {b.grade} for {b.host}, checked {day(b.issued_at)}</span>
                <button type="button" className="btn-ghost text-xs" disabled={saving} onClick={() => change(b.id, false)} aria-label={`Make the grade ${b.grade} badge from ${day(b.issued_at)} private`}>
                  Make private
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {latest.public && (
        <div className="space-y-3">
          <img src={`/api/securebuild/badge?id=${latest.id}`} alt={`SecureBuild badge, grade ${latest.grade}`} height="20" />
          <CopyField id="sb-badge-html" label="HTML for your website" value={embed.html} />
          <CopyField id="sb-badge-md" label="Markdown for your README" value={embed.markdown} />
          <p className="text-xs text-coffee-600">
            The badge links to its <Link className="underline" to={`/securebuild/verify/${latest.id}`}>public check page</Link>, which says exactly what was checked.
            It means “passed SecureBuild’s automated passive checks” — never call it a certification or say your product is “secured”.
          </p>
        </div>
      )}
    </div>
  );
}
