// The portfolio document: what a learner writes on /portfolio and what
// /p/<handle> shows to anyone with the link.
//
// sanitizePortfolio() runs on the way OUT (before saving) and on the way IN
// (before rendering a public page), because the stored JSON is client-written:
// anyone can save whatever their own token allows. So the public page never
// trusts it — every string is trimmed and capped, links must be http(s), and
// achievements are reduced to ids Areté knows, rendered from Areté's own
// titles. A forged blob can at worst claim rooms its author did not solve,
// which the page already says it cannot rule out: it is self-reported.

import { trackMeta } from '../data/trackMeta';
import { LINUX_LABS } from '../data/linuxLabs';
import { PATHWAYS, pathwayProgress } from '../data/careerPathways';

export const PORTFOLIO_VERSION = 1;
export const LIMITS = {
  name: 80, headline: 120, location: 60, about: 1200,
  linkLabel: 40, url: 300, links: 4,
  projectTitle: 120, projectSummary: 2000, skill: 48, skills: 8, projects: 8,
};

const ROOM_IDS = new Set(trackMeta.security.moduleIndex.map((m) => m.id));
const LAB_IDS = new Set(LINUX_LABS.map((l) => l.id));
const PATHWAY_IDS = new Set(PATHWAYS.map((p) => p.id));

/** 3–32 characters: lowercase letters, digits and inner hyphens. */
export function validHandle(handle) {
  return typeof handle === 'string' && /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(handle);
}

/** A display-safe http(s) URL, or '' — never javascript:, data: or credentials. */
export function safeUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  let value = raw.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (url.username || url.password) return '';
    const href = url.href;
    return href.length <= LIMITS.url ? href : '';
  } catch {
    return '';
  }
}

// Strip control characters (keeping newlines in long text) and cap.
function text(value, max, { multiline = false } = {}) {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(multiline ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ');
  const trimmed = multiline ? cleaned.replace(/\n{3,}/g, '\n\n').trim() : cleaned.replace(/\s+/g, ' ').trim();
  return trimmed.slice(0, max);
}

const known = (ids, set) => (Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string' && set.has(id)))] : []);
const count = (n, max) => (Number.isInteger(n) && n >= 0 ? Math.min(n, max) : 0);

export function emptyPortfolio(name = '') {
  return {
    v: PORTFOLIO_VERSION,
    name: text(name, LIMITS.name),
    headline: '',
    location: '',
    about: '',
    pathway: null,
    links: [],
    projects: [],
    showProgress: true,
    achievements: { rooms: [], labs: [], pathways: [] },
  };
}

export function sanitizePortfolio(raw) {
  const base = emptyPortfolio();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const links = (Array.isArray(raw.links) ? raw.links : [])
    .map((l) => ({ label: text(l?.label, LIMITS.linkLabel), url: safeUrl(l?.url) }))
    .filter((l) => l.url)
    .slice(0, LIMITS.links);
  const projects = (Array.isArray(raw.projects) ? raw.projects : [])
    .map((p, i) => ({
      id: text(p?.id, 40) || `p${i + 1}`,
      title: text(p?.title, LIMITS.projectTitle),
      summary: text(p?.summary, LIMITS.projectSummary, { multiline: true }),
      skills: (Array.isArray(p?.skills) ? p.skills : []).map((s) => text(s, LIMITS.skill)).filter(Boolean).slice(0, LIMITS.skills),
      url: safeUrl(p?.url),
    }))
    .filter((p) => p.title)
    .slice(0, LIMITS.projects);
  const a = raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {};
  const pathways = (Array.isArray(a.pathways) ? a.pathways : [])
    .filter((p) => p && PATHWAY_IDS.has(p.id))
    .map((p) => {
      const total = count(p.total, 200);
      return { id: p.id, done: Math.min(count(p.done, 200), total), total };
    });
  return {
    ...base,
    name: text(raw.name, LIMITS.name),
    headline: text(raw.headline, LIMITS.headline),
    location: text(raw.location, LIMITS.location),
    about: text(raw.about, LIMITS.about, { multiline: true }),
    pathway: PATHWAY_IDS.has(raw.pathway) ? raw.pathway : null,
    links,
    projects,
    showProgress: raw.showProgress !== false,
    achievements: { rooms: known(a.rooms, ROOM_IDS), labs: known(a.labs, LAB_IDS), pathways },
  };
}

/** Snapshot of finished rooms, labs and pathway progress, from useLearningSources. */
export function achievementsFrom(sources) {
  return {
    rooms: known([...sources.rooms], ROOM_IDS),
    labs: known([...sources.labs], LAB_IDS),
    pathways: PATHWAYS.map((p) => ({ id: p.id, ...pathwayProgress(p, sources) }))
      .filter((p) => p.done > 0)
      .map(({ id, done, total }) => ({ id, done, total })),
  };
}

/** Suggest a handle from a name: "Ada Okon" → "ada-okon". */
export function suggestHandle(name) {
  const base = String(name || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/, '');
  return validHandle(base) ? base : '';
}

export const SELF_REPORTED_NOTICE =
  'Self-reported. These are practice exercises completed in Areté’s browser labs and security rooms, recorded by the learner’s own account. It is practice, not a certification, and Areté does not verify identity or review this page.';
