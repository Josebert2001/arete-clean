// Exposed files — safe GET requests for paths that should never be public.
//
// Detection only. At most 512 bytes of each response are held in memory, long
// enough to recognise the file type, then discarded. The finding records the
// path, the status code and what the file looked like — never its contents.
//
// Soft-404 guard: many sites answer 200 with their home page for any path. A
// random path is fetched first, and every probe must ALSO match a fingerprint
// specific to that file type, so a catch-all page can never look like a .env.

import crypto from 'node:crypto';

const PEEK_BYTES = 512;

const looksLikeHtml = (text) => /<(!doctype|html|head|body)\b/i.test(text);

export const PROBES = [
  {
    path: '/.env', key: 'exposed.env',
    match: (buf) => {
      const text = buf.toString('utf8');
      if (looksLikeHtml(text)) return null;
      const lines = text.split(/\r?\n/).filter((l) => /^\s*(export\s+)?[A-Z][A-Z0-9_]{1,60}\s*=/.test(l));
      return lines.length >= 2 ? 'Content looks like environment variables (KEY=value lines).' : null;
    },
  },
  {
    path: '/.git/config', key: 'exposed.git',
    match: (buf) => (/^\s*\[(core|remote|branch)\b/m.test(buf.toString('utf8')) ? 'Content looks like a Git config file.' : null),
  },
  {
    path: '/.git/HEAD', key: 'exposed.git',
    match: (buf) => (/^ref: refs\/heads\//.test(buf.toString('utf8')) ? 'Content looks like a Git HEAD file.' : null),
  },
  {
    path: '/backup.zip', key: 'exposed.backup_archive',
    match: (buf) => (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04 ? 'Content is a ZIP archive.' : null),
  },
  {
    path: '/backup.sql', key: 'exposed.sql_dump',
    match: (buf) => {
      const text = buf.toString('utf8');
      return !looksLikeHtml(text) && /(CREATE TABLE|INSERT INTO|-- MySQL dump|PostgreSQL database dump)/i.test(text) ? 'Content looks like a SQL database dump.' : null;
    },
  },
  {
    path: '/phpinfo.php', key: 'exposed.phpinfo',
    match: (buf) => (/<title>\s*(phpinfo\(\)|PHP \d)/i.test(buf.toString('utf8')) ? 'Page looks like PHP\'s phpinfo() output.' : null),
  },
  {
    path: '/.DS_Store', key: 'exposed.ds_store',
    match: (buf) => (buf.length >= 8 && buf.readUInt32BE(0) === 1 && buf.toString('latin1', 4, 8) === 'Bud1' ? 'Content is a macOS .DS_Store file.' : null),
  },
  {
    path: '/server-status', key: 'exposed.server_status',
    match: (buf) => (/Apache Server Status/i.test(buf.toString('utf8')) ? 'Page looks like Apache server-status.' : null),
  },
];

// Folders where an "Index of" page commonly appears.
export const LISTING_PATHS = ['/', '/uploads/', '/backup/', '/images/'];

export function isDirectoryListing(buf) {
  const text = buf.toString('utf8');
  return /<title>\s*Index of \//i.test(text) || /<h1>\s*Index of \//i.test(text) || /<title>Directory listing for \//i.test(text);
}

/**
 * @param {(url: string, opts: object) => Promise<{status, body}>} fetcher  safeRequest bound to the verified host
 */
export async function checkExposedFiles(origin, fetcher) {
  const findings = [];
  const get = (path) => fetcher(`${origin}${path}`, { maxBytes: PEEK_BYTES, timeoutMs: 6000, follow: false });

  // Baseline for logging only: fingerprints already rule out catch-all pages,
  // but knowing the site does this explains "200" in the evidence.
  let catchAll = false;
  try {
    const base = await get(`/arete-${crypto.randomBytes(6).toString('hex')}.txt`);
    catchAll = base.status === 200;
  } catch {
    catchAll = false;
  }

  const results = await Promise.allSettled(PROBES.map(async (probe) => {
    const res = await get(probe.path);
    if (res.status !== 200) return null;
    const why = probe.match(res.body);
    return why ? { key: probe.key, location: probe.path, evidence: `GET ${probe.path} returned 200. ${why} Contents were not stored.` } : null;
  }));

  const seen = new Set();
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value && !seen.has(r.value.key)) {
      seen.add(r.value.key);
      findings.push(r.value);
    }
  }

  const listings = await Promise.allSettled(LISTING_PATHS.map(async (path) => {
    const res = await get(path);
    return res.status === 200 && isDirectoryListing(res.body) ? path : null;
  }));
  const listed = listings.filter((r) => r.status === 'fulfilled' && r.value).map((r) => r.value);
  if (listed.length) {
    findings.push({ key: 'exposed.directory_listing', location: listed.join(', '), evidence: `Directory listing is shown at ${listed.join(', ')}.` });
  }

  // A probe that timed out or was refused tells us nothing about that file,
  // so the scan says the check did not finish — which also withholds a badge
  // (scan.js) — instead of reading silence as "nothing exposed".
  const tried = results.length + listings.length;
  const unanswered = [...results, ...listings].filter((r) => r.status === 'rejected').length;
  if (unanswered) {
    findings.push({
      key: 'scan.check_failed',
      evidence: `${unanswered} of ${tried} exposed-file requests got no answer, so those files were not checked.`,
      detail: { check: 'exposed files', unanswered, tried },
    });
  }

  return { findings, catchAll };
}
