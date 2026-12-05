import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import PortfolioView from '../components/PortfolioView';
import { usePrintSheet } from '../components/usePrintSheet';
import { fetchPublicPortfolio } from '../utils/portfolioApi';
import { validHandle } from '../utils/portfolio';
import { usePageTitle } from '../utils/usePageTitle';

// A learner's page is shared by link, not found by search: robots.txt also
// disallows /p/, and this tag covers an engine that arrives by a link anyway.
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

/** `/p/:handle` — a published portfolio. Public: no sign-in needed. */
export default function PublicPortfolio() {
  const { handle = '' } = useParams();
  const normalized = handle.toLowerCase();
  const valid = validHandle(normalized);
  const [state, setState] = useState({ status: 'loading', for: null });
  useNoIndex();
  usePrintSheet(state.status === 'ready');
  usePageTitle(state.status === 'ready' ? `${state.content.name || 'Portfolio'}: portfolio` : 'Portfolio');

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    fetchPublicPortfolio(normalized).then((result) => {
      if (!cancelled) setState({ ...result, for: normalized });
    });
    return () => { cancelled = true; };
  }, [normalized, valid]);

  const status = !valid ? 'not_found' : state.for === normalized ? state.status : 'loading';

  if (status === 'loading') return <p role="status" className="px-6 py-16 text-center text-coffee-600">Loading portfolio…</p>;
  if (status !== 'ready') {
    return (
      <div className="mx-auto max-w-xl px-6 py-16 text-center">
        <h1 className="display-heading text-3xl text-ink">
          {status === 'not_found' ? 'No portfolio here' : 'This portfolio can’t be shown right now'}
        </h1>
        <p className="mt-3 text-coffee-700">
          {status === 'not_found'
            ? 'The link may be mistyped, or its owner has unpublished the page.'
            : 'Please try again in a little while.'}
        </p>
      </div>
    );
  }
  return (
    <div className="px-4 py-10 sm:px-6">
      <PortfolioView content={state.content} updatedAt={state.updatedAt} />
      <p className="no-print mx-auto mt-4 max-w-3xl text-right">
        <button type="button" onClick={() => window.print()} className="btn-ghost inline-flex items-center gap-1.5 text-sm">
          <Printer className="h-4 w-4" aria-hidden="true" /> Print or save as PDF
        </button>
      </p>
    </div>
  );
}
