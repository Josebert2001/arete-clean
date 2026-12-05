import { ExternalLink, MapPin, ShieldCheck, Terminal, Flag, Route } from 'lucide-react';
import { trackMeta } from '../data/trackMeta';
import { LINUX_LABS } from '../data/linuxLabs';
import { getPathway } from '../data/careerPathways';
import { SELF_REPORTED_NOTICE } from '../utils/portfolio';

const ROOMS = Object.fromEntries(trackMeta.security.moduleIndex.map((m) => [m.id, m]));
const LABS = Object.fromEntries(LINUX_LABS.map((l) => [l.id, l]));

/**
 * One portfolio, as an employer sees it. Takes an already-sanitised document
 * (utils/portfolio) and renders text only: no HTML, no markdown, and links only
 * after safeUrl() has accepted them. Shared by the editor's preview and the
 * public /p/<handle> page so the two can never differ.
 */
export default function PortfolioView({ content, updatedAt = null }) {
  const pathway = content.pathway ? getPathway(content.pathway) : null;
  const { rooms, labs, pathways } = content.achievements;
  const skills = [...new Set(labs.flatMap((id) => LABS[id]?.skills ?? []))];
  const hasProgress = content.showProgress && (rooms.length || labs.length || pathways.length);

  return (
    <article className="portfolio-sheet mx-auto max-w-3xl rounded-2xl border border-coffee-200 bg-paper px-6 py-8 sm:px-10">
      <header className="border-b border-coffee-200 pb-6">
        <h1 className="display-heading text-4xl text-ink">{content.name || 'Your name'}</h1>
        {content.headline && <p className="mt-2 text-lg text-coffee-700">{content.headline}</p>}
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-coffee-600">
          {pathway && <span className="inline-flex items-center gap-1"><Route className="h-4 w-4" aria-hidden="true" />Working towards: {pathway.title}</span>}
          {content.location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{content.location}</span>}
        </p>
        {content.links.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {content.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} rel="noopener noreferrer nofollow ugc" target="_blank" className="inline-flex items-center gap-1 font-semibold text-ink underline underline-offset-4">
                  {link.label || new URL(link.url).hostname} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      {content.about && (
        <section className="mt-6">
          <h2 className="font-display text-xl font-bold text-ink">About</h2>
          <p className="mt-2 whitespace-pre-line text-coffee-800">{content.about}</p>
        </section>
      )}

      {content.projects.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold text-ink">Projects and write-ups</h2>
          <ul className="mt-3 space-y-5">
            {content.projects.map((p) => (
              <li key={p.id} className="break-inside-avoid">
                <h3 className="font-semibold text-ink">
                  {p.url ? (
                    <a href={p.url} rel="noopener noreferrer nofollow ugc" target="_blank" className="underline underline-offset-4">{p.title}</a>
                  ) : p.title}
                </h3>
                {p.summary && <p className="mt-1 whitespace-pre-line text-sm text-coffee-800">{p.summary}</p>}
                {p.skills.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {p.skills.map((s) => <li key={s} className="rounded-full border border-coffee-200 px-2 py-0.5 text-xs text-coffee-700">{s}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasProgress ? (
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold text-ink">Hands-on practice on Areté</h2>
          {pathways.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-coffee-800">
              {pathways.map((p) => (
                <li key={p.id}>{getPathway(p.id)?.title} pathway: {p.done} of {p.total} steps</li>
              ))}
            </ul>
          )}
          {labs.length > 0 && (
            <div className="mt-4 break-inside-avoid">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink"><Terminal className="h-4 w-4" aria-hidden="true" />Linux labs finished ({labs.length})</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-coffee-800">
                {labs.map((id) => <li key={id}>{LABS[id].title}: {LABS[id].summary}</li>)}
              </ul>
            </div>
          )}
          {rooms.length > 0 && (
            <div className="mt-4 break-inside-avoid">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink"><Flag className="h-4 w-4" aria-hidden="true" />Security rooms completed ({rooms.length} of {trackMeta.security.moduleIndex.length})</h3>
              <p className="mt-1 text-sm text-coffee-800">{rooms.map((id) => ROOMS[id].title).join(' · ')}</p>
            </div>
          )}
          {skills.length > 0 && (
            <p className="mt-4 text-sm text-coffee-700"><span className="font-semibold text-ink">Skills practised:</span> {skills.join(' · ')}</p>
          )}
        </section>
      ) : null}

      <footer className="mt-10 border-t border-coffee-200 pt-4 text-xs text-coffee-600">
        <p className="flex gap-1.5"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />{SELF_REPORTED_NOTICE}</p>
        {updatedAt && <p className="mt-1">Last updated {new Date(updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
      </footer>
    </article>
  );
}
