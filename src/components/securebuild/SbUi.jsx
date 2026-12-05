// Small shared pieces for the SecureBuild pages.
import { Link } from 'react-router-dom';
import { Loader2, ArrowLeft } from 'lucide-react';

export const INPUT_CLASS = 'w-full px-4 py-3 text-sm bg-cream border border-coffee-200 rounded-xl text-ink placeholder:text-coffee-400 focus:outline-none focus:border-coffee-500 focus:ring-2 focus:ring-coffee-100';
export const LABEL_CLASS = 'block text-xs font-medium text-coffee-700 mb-2';

export function SbLoading({ label = 'Loading…' }) {
  return (
    <div className="py-24 flex items-center justify-center" role="status">
      <Loader2 size={22} className="animate-spin text-coffee-500" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function SbPage({ children, back }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {back && (
        <Link to={back.to} className="inline-flex items-center gap-1.5 text-sm text-coffee-700 hover:text-ink mb-6">
          <ArrowLeft size={14} /> {back.label}
        </Link>
      )}
      {children}
    </div>
  );
}

export function SbNotice({ status }) {
  if (status === 'not_set_up') {
    return (
      <div className="bg-paper border border-coffee-200 rounded-xl p-5 text-sm text-coffee-700" role="status">
        <p className="font-semibold text-ink mb-1">SecureBuild is not set up yet</p>
        <p>The database migration for SecureBuild has not been applied. An admin can see which setup steps are missing under Database setup on /admin.</p>
      </div>
    );
  }
  if (status === 'not_found') {
    return <p className="text-coffee-700" role="status">That project does not exist, or it belongs to someone else.</p>;
  }
  return (
    <p className="text-rust" role="alert">Something went wrong loading SecureBuild. Check your connection and try again.</p>
  );
}

export function GradePill({ grade, score }) {
  if (!grade) return <span className="text-xs font-mono text-coffee-600">No score yet</span>;
  const tone = grade === 'A' || grade === 'B' ? 'bg-moss/10 text-moss border-moss/30'
    : grade === 'C' ? 'bg-ember/10 text-ember border-ember/30'
      : 'bg-rust/10 text-rust border-rust/30';
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-full border ${tone}`}>
      Grade {grade}{Number.isFinite(score) ? ` · ${score}/100` : ''}
    </span>
  );
}
