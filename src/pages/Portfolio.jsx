import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Pencil, Plus, Printer, Trash2, Globe, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLearningSources } from '../components/useLearningSources';
import PortfolioView from '../components/PortfolioView';
import { PATHWAYS, allSteps } from '../data/careerPathways';
import { getLab } from '../data/linuxLabs';
import { LIMITS, achievementsFrom, emptyPortfolio, sanitizePortfolio, suggestHandle, validHandle } from '../utils/portfolio';
import { loadOwnPortfolio, saveOwnPortfolio } from '../utils/portfolioApi';
import { usePrintSheet } from '../components/usePrintSheet';
import { usePageTitle } from '../utils/usePageTitle';

const draftKey = (userId) => `arete-portfolio-draft:${userId}`;
function readDraft(userId) {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    // Blocked storage or a corrupt draft: start from the saved copy instead.
    return null;
  }
}
function clearDraft(userId) {
  try {
    localStorage.removeItem(draftKey(userId));
  } catch (err) {
    console.warn('Portfolio draft could not be cleared from this device:', err);
  }
}

const field = 'mt-1 w-full rounded-lg border border-coffee-200 bg-paper px-3 py-2 text-sm text-ink';
const labelClass = 'text-sm font-semibold text-ink';

/** `/portfolio` — write the portfolio, preview it, publish it. */
export default function Portfolio() {
  usePageTitle('My portfolio');
  const { user, profile, authEnabled } = useAuth();
  // RequireAuth guards the route; with auth switched off (no Supabase
  // configured) the draft lives on this device under a local key.
  if (!user && authEnabled) return null;
  return <PortfolioEditor key={user?.id ?? 'local'} userId={user?.id ?? 'local'} defaultName={profile?.full_name || ''} />;
}

function PortfolioEditor({ userId, defaultName }) {
  const { sources } = useLearningSources();
  const [load, setLoad] = useState({ status: 'loading' });
  // Unsaved work from an earlier visit on this device, read once.
  const [initialDraft] = useState(() => readDraft(userId));
  const hadDraft = initialDraft !== null;
  const [doc, setDoc] = useState(() => sanitizePortfolio(initialDraft?.doc ?? emptyPortfolio(defaultName)));
  const [handle, setHandle] = useState(() => initialDraft?.handle ?? suggestHandle(defaultName));
  const [published, setPublished] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [dirty, setDirty] = useState(false);
  // The account copy, kept while a device draft is shown instead of it, so the
  // learner can go back to it.
  const [savedRow, setSavedRow] = useState(null);
  // Counts edits, so a save can tell whether the learner changed anything
  // while it was in flight and must not be overwritten.
  const edits = useRef(0);
  // Whether the learner chose the link name here. Otherwise the account's link
  // name wins, so a draft or a default never moves a link already shared.
  const handleEdited = useRef(initialDraft?.handleEdited === true);
  const markEdited = () => { edits.current += 1; setDirty(true); };
  usePrintSheet(preview);

  useEffect(() => {
    let cancelled = false;
    loadOwnPortfolio(userId)
      .catch((err) => {
        console.error('portfolio: load failed:', err);
        return { status: 'error', message: 'Your saved portfolio could not be loaded. Try again in a moment.' };
      })
      .then((result) => {
        if (cancelled) return;
        setLoad(result);
        if (result.status !== 'ready' || !result.row) return;
        setPublished(result.row.published);
        setHidden(result.row.hidden);
        if (!hadDraft && edits.current === 0) {
          setDoc(result.row.content);
          setHandle(result.row.handle);
          return;
        }
        // Keep the device's unsaved changes on screen, but never a link name
        // the learner did not choose: the account's one may already be shared.
        if (!handleEdited.current) setHandle(result.row.handle);
        setSavedRow(result.row);
        setDirty(true);
      });
    return () => { cancelled = true; };
  }, [userId, hadDraft]);

  // Every edit is kept on this device at once, so nothing typed is lost to a
  // closed tab or a failed save.
  useEffect(() => {
    if (!dirty) return;
    try {
      localStorage.setItem(draftKey(userId), JSON.stringify({ doc, handle, handleEdited: handleEdited.current }));
    } catch (err) {
      console.warn('Portfolio draft could not be kept on this device:', err);
    }
  }, [doc, handle, dirty, userId]);

  const achievements = useMemo(() => achievementsFrom(sources), [sources]);
  const live = useMemo(() => sanitizePortfolio({ ...doc, achievements }), [doc, achievements]);

  const update = (patch) => { setDoc((d) => ({ ...d, ...patch })); markEdited(); setMessage(null); };
  const updateProject = (i, patch) => update({ projects: doc.projects.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const updateLink = (i, patch) => update({ links: doc.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  const suggestions = useMemo(() => {
    const chosen = doc.pathway ? PATHWAYS.filter((p) => p.id === doc.pathway) : PATHWAYS;
    const used = new Set(doc.projects.map((p) => p.id));
    return chosen.flatMap((p) => allSteps(p).filter((s) => s.kind === 'project' && !used.has(s.id)).map((s) => ({ ...s, pathway: p })));
  }, [doc.pathway, doc.projects]);

  function addProject(step) {
    const lab = step?.from ? getLab(step.from) : null;
    const used = new Set(doc.projects.map((p) => p.id));
    let n = 1;
    while (used.has(`own-${n}`)) n++;
    update({
      projects: [...doc.projects, {
        id: step?.id ?? `own-${n}`,
        title: step?.title ?? '',
        summary: '',
        skills: lab?.skills ?? [],
        url: '',
      }],
    });
  }

  function restoreSavedCopy() {
    if (!savedRow) return;
    setDoc(savedRow.content);
    setHandle(savedRow.handle);
    handleEdited.current = false;
    edits.current += 1;
    clearDraft(userId);
    setDirty(false);
    setSavedRow(null);
    setMessage(null);
  }

  async function save(nextPublished = published) {
    if (load.status === 'loading') {
      setMessage({ kind: 'info', text: 'Still loading your saved portfolio. Try again in a moment.' });
      return;
    }
    if (load.status === 'error') {
      // Without the account copy, a save could replace work saved elsewhere.
      setMessage({ kind: 'error', text: 'Your saved portfolio couldn’t be loaded, so saving now could replace it. Your changes are kept on this device; reload the page to try again.' });
      return;
    }
    if (nextPublished && !validHandle(handle)) {
      setMessage({ kind: 'error', text: 'Choose a link name of 3 to 32 lowercase letters, numbers or hyphens before publishing.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    const editsAtSubmit = edits.current;
    const content = sanitizePortfolio({ ...doc, achievements });
    const result = validHandle(handle)
      ? await saveOwnPortfolio(userId, { handle, published: nextPublished, content })
      : { status: 'needs_handle' };
    setSaving(false);
    if (result.status === 'saved') {
      setPublished(result.row.published);
      setHidden(result.row.hidden);
      if (edits.current === editsAtSubmit) {
        setDoc(content);
        setDirty(false);
        setSavedRow(null);
        clearDraft(userId);
        setMessage({ kind: 'ok', text: result.row.published ? 'Saved and published.' : 'Saved to your account.' });
      } else {
        // Typed while the save was in flight: keep those edits (and the draft).
        setMessage({ kind: 'info', text: 'Saved, but you made more changes while it was saving. Save again to keep them.' });
      }
    } else if (result.status === 'unavailable') {
      setMessage({ kind: 'info', text: 'Saved on this device. Sharing a public link isn’t switched on yet; you can still print the portfolio or save it as a PDF.' });
    } else if (result.status === 'needs_handle') {
      setMessage({ kind: 'info', text: 'Saved on this device. Add a link name to save it to your account.' });
    } else {
      setMessage({ kind: 'error', text: result.message });
    }
  }

  const publicUrl = typeof window !== 'undefined' ? `${window.location.origin}/p/${handle}` : `/p/${handle}`;
  const canShare = load.status === 'ready';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <header className="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-heading text-3xl text-ink sm:text-4xl">My portfolio</h1>
          <p className="mt-2 max-w-2xl text-coffee-700">
            A page you can show employers: your projects, plus the labs and rooms you finished on Areté.
            {' '}<Link to="/pathways" className="underline underline-offset-4">Pathways</Link> suggest what to write.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPreview((p) => !p)} className="btn-ghost inline-flex items-center gap-1.5 text-sm" aria-pressed={preview}>
            {preview ? <><Pencil className="h-4 w-4" aria-hidden="true" /> Edit</> : <><Eye className="h-4 w-4" aria-hidden="true" /> Preview</>}
          </button>
          {preview && (
            <button type="button" onClick={() => window.print()} className="btn-ghost inline-flex items-center gap-1.5 text-sm">
              <Printer className="h-4 w-4" aria-hidden="true" /> Print or save as PDF
            </button>
          )}
        </div>
      </header>

      {load.status === 'error' && <p role="alert" className="no-print mb-4 text-sm text-rust">{load.message}</p>}
      {hidden && (
        <p role="alert" className="no-print mb-4 rounded-lg border border-rust/40 px-4 py-3 text-sm text-rust">
          An administrator has taken your public page down. You can still edit and print your portfolio.
        </p>
      )}

      {savedRow && (
        <div role="status" className="no-print mb-4 rounded-lg border border-coffee-200 bg-cream px-4 py-3 text-sm text-coffee-700">
          This shows changes kept on this device that are not saved to your account yet. Save to update your portfolio, or{' '}
          <button type="button" onClick={restoreSavedCopy} disabled={saving} className="font-semibold text-ink underline underline-offset-4">
            go back to the saved copy
          </button>.
        </div>
      )}

      {load.status === 'loading' && !hadDraft ? (
        // Editing waits for the saved copy: changes started from an empty page
        // would replace it on the next save.
        <p role="status" className="text-coffee-700">Loading your portfolio…</p>
      ) : preview ? (
        <PortfolioView content={live} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-8">
            <section className="space-y-4" aria-labelledby="pf-about">
              <h2 id="pf-about" className="font-display text-xl font-bold text-ink">About you</h2>
              <div>
                <label htmlFor="pf-name" className={labelClass}>Name</label>
                <input id="pf-name" className={field} value={doc.name} maxLength={LIMITS.name} onChange={(e) => update({ name: e.target.value })} />
              </div>
              <div>
                <label htmlFor="pf-headline" className={labelClass}>Headline</label>
                <input id="pf-headline" className={field} value={doc.headline} maxLength={LIMITS.headline} placeholder="Cybersecurity student looking for a SOC internship" onChange={(e) => update({ headline: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pf-pathway" className={labelClass}>Working towards</label>
                  <select id="pf-pathway" className={field} value={doc.pathway ?? ''} onChange={(e) => update({ pathway: e.target.value || null })}>
                    <option value="">Not set</option>
                    {PATHWAYS.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="pf-location" className={labelClass}>Location (optional)</label>
                  <input id="pf-location" className={field} value={doc.location} maxLength={LIMITS.location} placeholder="Uyo, Nigeria" onChange={(e) => update({ location: e.target.value })} />
                </div>
              </div>
              <div>
                <label htmlFor="pf-bio" className={labelClass}>A short introduction</label>
                <textarea id="pf-bio" className={field} rows={4} value={doc.about} maxLength={LIMITS.about} placeholder="What you are studying, what you enjoy, and the role you want next." onChange={(e) => update({ about: e.target.value })} />
              </div>
            </section>

            <section className="space-y-3" aria-labelledby="pf-links">
              <h2 id="pf-links" className="font-display text-xl font-bold text-ink">Links</h2>
              <p className="text-sm text-coffee-600">GitHub, LinkedIn, a blog. Only web addresses (https://…) are kept.</p>
              {doc.links.map((link, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
                  <div>
                    <label htmlFor={`pf-link-label-${i}`} className="sr-only">Link {i + 1} label</label>
                    <input id={`pf-link-label-${i}`} className={field} value={link.label} maxLength={LIMITS.linkLabel} placeholder="GitHub" onChange={(e) => updateLink(i, { label: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`pf-link-url-${i}`} className="sr-only">Link {i + 1} address</label>
                    <input id={`pf-link-url-${i}`} className={field} value={link.url} maxLength={LIMITS.url} inputMode="url" placeholder="https://github.com/you" onChange={(e) => updateLink(i, { url: e.target.value })} />
                  </div>
                  <button type="button" onClick={() => update({ links: doc.links.filter((_, j) => j !== i) })} className="mt-1 self-start rounded-lg p-2 text-coffee-600 hover:text-rust" aria-label={`Remove link ${i + 1}`}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {doc.links.length < LIMITS.links && (
                <button type="button" onClick={() => update({ links: [...doc.links, { label: '', url: '' }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Add a link
                </button>
              )}
            </section>

            <section className="space-y-4" aria-labelledby="pf-projects">
              <h2 id="pf-projects" className="font-display text-xl font-bold text-ink">Projects and write-ups</h2>
              <p className="text-sm text-coffee-600">
                Employers read these first. Describe what you did, what you found and what you would recommend.
                Link a full write-up if you have one (a GitHub repository or a blog post).
              </p>
              {doc.projects.map((project, i) => (
                <fieldset key={project.id} className="rounded-xl border border-coffee-200 bg-cream p-4">
                  <legend className="px-1 text-xs font-mono uppercase tracking-widest text-coffee-500">Project {i + 1}</legend>
                  <div className="space-y-3">
                    <div>
                      <label htmlFor={`pf-p-title-${i}`} className={labelClass}>Title</label>
                      <input id={`pf-p-title-${i}`} className={field} value={project.title} maxLength={LIMITS.projectTitle} onChange={(e) => updateProject(i, { title: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`pf-p-summary-${i}`} className={labelClass}>Summary</label>
                      <textarea id={`pf-p-summary-${i}`} className={field} rows={5} value={project.summary} maxLength={LIMITS.projectSummary} onChange={(e) => updateProject(i, { summary: e.target.value })} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`pf-p-skills-${i}`} className={labelClass}>Skills (comma-separated)</label>
                        <input
                          id={`pf-p-skills-${i}`}
                          className={field}
                          value={project.skills.join(', ')}
                          onChange={(e) => updateProject(i, { skills: e.target.value.split(',').map((s) => s.trimStart()).slice(0, LIMITS.skills) })}
                        />
                      </div>
                      <div>
                        <label htmlFor={`pf-p-url-${i}`} className={labelClass}>Link to the full write-up (optional)</label>
                        <input id={`pf-p-url-${i}`} className={field} value={project.url} inputMode="url" maxLength={LIMITS.url} onChange={(e) => updateProject(i, { url: e.target.value })} />
                      </div>
                    </div>
                    <button type="button" onClick={() => update({ projects: doc.projects.filter((_, j) => j !== i) })} className="inline-flex items-center gap-1 text-sm text-coffee-600 hover:text-rust">
                      <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove project
                    </button>
                  </div>
                </fieldset>
              ))}
              {doc.projects.length < LIMITS.projects && (
                <div className="space-y-2">
                  {suggestions.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold text-ink">Start from a pathway project</p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {suggestions.map((s) => (
                          <li key={s.id}>
                            <button type="button" onClick={() => addProject(s)} className="rounded-full border border-coffee-200 px-3 py-1 text-xs font-semibold text-coffee-700 hover:border-ink">
                              + {s.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <button type="button" onClick={() => addProject(null)} className="inline-flex items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4">
                    <Plus className="h-4 w-4" aria-hidden="true" /> Add your own project
                  </button>
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border border-coffee-200 bg-paper p-5" aria-labelledby="pf-share">
              <h2 id="pf-share" className="font-display text-xl font-bold text-ink">Save and share</h2>
              <div>
                <label htmlFor="pf-handle" className={labelClass}>Your link</label>
                <div className="mt-1 flex items-center rounded-lg border border-coffee-200 bg-paper text-sm">
                  <span className="pl-3 text-coffee-500" aria-hidden="true">/p/</span>
                  <input
                    id="pf-handle"
                    className="min-w-0 flex-1 bg-transparent px-1 py-2 text-ink outline-none"
                    value={handle}
                    maxLength={32}
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-describedby="pf-handle-help"
                    onChange={(e) => { setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); handleEdited.current = true; markEdited(); }}
                  />
                </div>
                <p id="pf-handle-help" className="mt-1 text-xs text-coffee-600">3 to 32 lowercase letters, numbers or hyphens. Anyone with the link can see a published page; it is kept out of search engines.</p>
              </div>
              <label className="flex items-start gap-2 text-sm text-coffee-700">
                <input type="checkbox" checked={doc.showProgress} onChange={(e) => update({ showProgress: e.target.checked })} className="mt-1" />
                Show the labs, rooms and pathway progress I finished on Areté
              </label>
              <div className="flex flex-wrap gap-3 pt-2">
                <button type="submit" disabled={saving} className="btn-ghost text-sm">{saving ? 'Saving…' : 'Save'}</button>
                {canShare && !published && (
                  <button type="button" disabled={saving || hidden} onClick={() => save(true)} className="btn-primary inline-flex items-center gap-1.5 text-sm">
                    <Globe className="h-4 w-4" aria-hidden="true" /> Save and publish
                  </button>
                )}
                {canShare && published && (
                  <button type="button" disabled={saving} onClick={() => save(false)} className="btn-ghost inline-flex items-center gap-1.5 text-sm">
                    <Lock className="h-4 w-4" aria-hidden="true" /> Unpublish
                  </button>
                )}
              </div>
              {message && (
                <p role={message.kind === 'error' ? 'alert' : 'status'} className={`text-sm ${message.kind === 'error' ? 'text-rust' : message.kind === 'ok' ? 'text-moss' : 'text-coffee-700'}`}>{message.text}</p>
              )}
              {published && !hidden && !dirty && (
                <p className="text-sm text-coffee-700">
                  Live at <a href={`/p/${handle}`} className="break-all font-semibold text-ink underline underline-offset-4">{publicUrl}</a>
                </p>
              )}
              {published && dirty && <p className="text-xs text-coffee-600">You have changes that aren’t on the public page yet. Save to update it.</p>}
            </section>
          </form>

          <aside className="space-y-4 text-sm">
            <div className="rounded-2xl border border-coffee-200 bg-cream p-4">
              <h2 className="font-display text-base font-bold text-ink">What gets added for you</h2>
              <p className="mt-1 text-coffee-700">
                {achievements.labs.length} Linux {achievements.labs.length === 1 ? 'lab' : 'labs'} and {achievements.rooms.length} security {achievements.rooms.length === 1 ? 'room' : 'rooms'} finished
                {achievements.pathways.length ? `, progress on ${achievements.pathways.length} pathway${achievements.pathways.length === 1 ? '' : 's'}` : ''}.
                This is updated each time you save.
              </p>
              <Link to="/labs" className="mt-2 inline-block font-semibold text-ink underline underline-offset-4">Do a lab</Link>
            </div>
            <div className="rounded-2xl border border-coffee-200 bg-cream p-4">
              <h2 className="font-display text-base font-bold text-ink">Keep it honest</h2>
              <p className="mt-1 text-coffee-700">
                The page says it is self-reported practice, not a certification. Write only about work you
                did, and never include real passwords, flags, client names or anyone’s personal data.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
