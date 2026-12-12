import { Link } from 'react-router-dom';
import { ArrowRight, Route } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLearningSources } from '../components/useLearningSources';
import { PATHWAYS, allSteps, pathwayProgress } from '../data/careerPathways';
import { usePageTitle } from '../utils/usePageTitle';

/** `/pathways` — every career pathway. */
export default function CareerPathways() {
  usePageTitle('Career pathways in cybersecurity');
  const { user } = useAuth();
  const { sources } = useLearningSources();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <header className="mb-10 max-w-3xl">
        <p className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-rust">
          <Route className="h-4 w-4" aria-hidden="true" /> Career pathways
        </p>
        <h1 className="display-heading text-4xl text-ink sm:text-5xl">From first command to first job application.</h1>
        <p className="mt-4 text-lg text-coffee-700">
          Each pathway is a route through Areté’s security rooms, Linux labs and code modules, ending in portfolio
          projects you can show an employer. Pick the work that interests you; you can follow more
          than one, and progress you make counts on every pathway that uses it.
        </p>
        <p className="mt-3 text-sm text-coffee-600">
          Not sure which fits?{' '}
          <Link to="/careers" className="font-semibold text-ink underline underline-offset-4">Explore career directions</Link>.
        </p>
      </header>

      <ul className="grid gap-5 md:grid-cols-3">
        {PATHWAYS.map((pathway) => {
          const p = pathwayProgress(pathway, sources);
          const labs = allSteps(pathway).filter((s) => s.kind === 'lab').length;
          const rooms = allSteps(pathway).filter((s) => s.kind === 'room').length;
          const projects = allSteps(pathway).filter((s) => s.kind === 'project').length;
          const modules = allSteps(pathway).filter((s) => s.kind === 'module').length;
          return (
            <li key={pathway.id}>
              <Link to={`/pathways/${pathway.id}`} className="flex h-full flex-col rounded-2xl border border-coffee-200 bg-cream p-6 hover:border-ember">
                <p className="font-mono text-xs uppercase tracking-widest text-coffee-500">{pathway.subtitle}</p>
                <h2 className="mt-2 font-display text-2xl font-bold text-ink">{pathway.title}</h2>
                <p className="mt-3 flex-1 text-sm text-coffee-700">{pathway.summary}</p>
                <p className="mt-4 font-mono text-xs text-coffee-600">{rooms} rooms · {labs} labs{modules ? ` · ${modules} code modules` : ''} · {projects} projects</p>
                {user && p.done > 0 && (
                  <div className="mt-3">
                    <div className="h-1.5 overflow-hidden rounded-full bg-coffee-100" aria-hidden="true">
                      <div className="h-full bg-moss" style={{ width: `${p.percent}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-coffee-600">{p.done} of {p.total} steps done</p>
                  </div>
                )}
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ink">
                  {user && p.done > 0 ? 'Continue' : 'See the pathway'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <section className="mt-12 grid gap-6 border-t border-coffee-200 pt-8 md:grid-cols-2">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">What a pathway is, and is not</h2>
          <p className="mt-2 text-sm text-coffee-700">
            It is a structured way to build skills and evidence. It is not a qualification, and
            finishing one does not guarantee a job. Employers hire on what you can show and explain,
            which is why every pathway ends with projects for your{' '}
            <Link to="/portfolio" className="underline underline-offset-4">portfolio</Link>.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Hands-on, on any phone</h2>
          <p className="mt-2 text-sm text-coffee-700">
            The <Link to="/labs" className="underline underline-offset-4">Linux labs</Link> run a simulated
            server in your browser: no install, no virtual machine, no data cost once loaded.
          </p>
        </div>
      </section>
    </div>
  );
}
